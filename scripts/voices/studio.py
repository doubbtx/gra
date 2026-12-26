# Studio: nagrywa kilka kwestii naraz modelem VoxCPM2 na zwykłym procesorze.
# Krótsze kwestie dostają z lewej puste miejsce, którego maska nie pozwala czytać.
import gc, logging, sys, time, warnings
import torch, torch.nn.functional as F
from einops import rearrange

warnings.filterwarnings('ignore'); logging.disable(logging.WARNING)
torch.jit.script = lambda f=None, *a, **k: f  # nowy torch już tego nie ma, a biblioteka o to prosi


def load():
    from voxcpm import VoxCPM
    torch.set_num_threads(4); t = time.time()
    m = VoxCPM('model', enable_denoiser=False, optimize=False, device='cpu'); t2 = m.tts_model
    # Wagi są w połówkowej precyzji, liczymy w pełnej. Tablice położenia trzeba policzyć od nowa, bo zaokrągliły się razem z wagami.
    t2.float(); t2.config.dtype = 'float32'
    for x in t2.modules():
        if hasattr(x, '_set_cos_sin_cache'):
            x.inv_freq = 1.0 / (x.base ** (torch.arange(0, x.dim, 2).float() / x.dim)); x._set_cos_sin_cache(x.max_position_embeddings, 'cpu', torch.float32)
    gc.collect(); print('wczytany', round(time.time() - t), 's', file=sys.stderr, flush=True)
    return m


PAD = {'n': None}
plain = F.scaled_dot_product_attention
def attention(q, k, v, attn_mask=None, is_causal=False, **kw):
    pad = PAD['n']
    if pad is None or q.size(0) != len(pad) or not (is_causal or attn_mask is not None): return plain(q, k, v, attn_mask=attn_mask, is_causal=is_causal, **kw)
    L = k.size(2); seen = (torch.arange(L)[None] >= pad[:, None])[:, None, None, :]
    if attn_mask is not None: return plain(q, k, v, attn_mask=attn_mask & seen, **kw)
    causal = torch.tril(torch.ones(L, L, dtype=torch.bool))[None, None] & seen
    return plain(q, k, v, attn_mask=causal | torch.eye(L, dtype=torch.bool)[None, None], **kw)
F.scaled_dot_product_attention = attention
torch.nn.functional.scaled_dot_product_attention = attention

class Studio:
    def __init__(self):
        self.m = load(False).tts_model; self.sr = self.m.sample_rate; self.refs = {}
    def row(self, text, ref):
        t = self.m; tok = torch.tensor(list(t.text_tokenizer(text)) + [t.audio_start_token], dtype=torch.long); n = len(tok)
        feat = torch.zeros((n, t.patch_size, t.audio_vae.latent_dim)); tm = torch.ones(n, dtype=torch.long); am = torch.zeros(n, dtype=torch.long)
        if ref:
            if ref not in self.refs: self.refs[ref] = t._make_ref_prefix(t._encode_wav(ref), torch.device('cpu'))
            a, b, c, d = self.refs[ref]; tok, feat, tm, am = torch.cat([a.long(), tok]), torch.cat([b.float(), feat]), torch.cat([c.long(), tm]), torch.cat([d.long(), am])
        return tok, feat, tm, am, n
    @torch.inference_mode()
    def record(self, texts, refs, seed, steps=10, cfg=2.0, longest=70):
        """Oddaje listę (nagranie, czy model sam skończył)."""
        t = self.m; rows = [self.row(x, r) for x, r in zip(texts, refs)]; B = len(rows); T = max(len(r[0]) for r in rows); torch.manual_seed(seed)
        pad = torch.tensor([T - len(r[0]) for r in rows]); left = lambda i: torch.stack([F.pad(r[i], (0, 0) * (r[i].dim() - 1) + (T - len(r[i]), 0)) for r in rows])
        text, feat, tm, am = left(0), left(1), left(2), left(3); PAD['n'] = pad if B > 1 else None
        for lm in (t.base_lm, t.residual_lm): lm.setup_cache(B, T + longest + 2, 'cpu', torch.float32)
        fe = t.enc_to_lm_proj(t.feat_encoder(feat)); scale = t.config.lm_config.scale_emb if t.config.lm_config.use_mup else 1.0
        x = tm[..., None] * t.base_lm.embed_tokens(text) * scale + am[..., None] * fe
        out, kv = t.base_lm(inputs_embeds=x, is_causal=True); t.base_lm.kv_cache.fill_caches(kv)
        out = t.fsq_layer(out) * am[..., None] + out * tm[..., None]; hid = out[:, -1]
        res, kv = t.residual_lm(inputs_embeds=t.fusion_concat_proj(torch.cat((out, am[..., None] * fe), -1)), is_causal=True); t.residual_lm.kv_cache.fill_caches(kv); res = res[:, -1]
        cond = feat[:, -1]; seq = []; end = [0] * B
        for i in range(longest):
            p = t.feat_decoder(mu=torch.cat((t.lm_to_dit_proj(hid), t.res_to_dit_proj(res)), -1), patch_size=t.patch_size, cond=cond.transpose(1, 2).contiguous(), n_timesteps=steps, cfg_value=cfg).transpose(1, 2)
            seq.append(p); cond = p; emb = t.enc_to_lm_proj(t.feat_encoder(p[:, None]))[:, 0]
            stop = t.stop_head(t.stop_actn(t.stop_proj(hid))).argmax(-1)
            for b in range(B):
                if not end[b] and i > 2 and stop[b] == 1: end[b] = i + 1
            if all(end): break
            hid = t.fsq_layer(t.base_lm.forward_step(emb, torch.tensor([t.base_lm.kv_cache.step()])).clone())
            res = t.residual_lm.forward_step(t.fusion_concat_proj(torch.cat((hid, emb), -1)), torch.tensor([t.residual_lm.kv_cache.step()])).clone()
        seq = torch.stack(seq, 1); PAD['n'] = None; done = []
        for b in range(B):
            z = rearrange(seq[b:b + 1, :end[b] or len(seq[b])], 'b t p d -> b d (t p)'); done.append((t.audio_vae.decode(z.float()).squeeze().cpu().numpy(), bool(end[b])))
        return done

// Jedna plansza miniatur z tych samych modeli co na arenie. Uruchom po starcie Vite.
const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader'] } : {});
  try {
    const page = await browser.newPage();
    await page.goto(process.argv[2] || 'http://localhost:5173/scrap/');
    const data = await page.evaluate(async () => {
      const { vehicle, chunk } = await import('/scrap/ui/models.ts');
      const { Art } = await import('/src/ui/figure.ts');
      const T = await import('/node_modules/three/build/three.module.js');
      const art = new Art();
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(17 * 192, 112);
      renderer.autoClear = false;
      renderer.setClearColor(0, 0);
      const scene = new T.Scene();
      const light = new T.DirectionalLight('#fff2d6', 3);
      light.position.set(-5, 9, 5);
      scene.add(light, new T.HemisphereLight('#fffaff', '#d4c6bf', 1.8));
      for (let i = 0; i < 17; i++) {
        const car = i < 4 ? vehicle(art, 0, [-1, -1, -1, -1, -1, -1, -1, -1, i]) : null;
        const model = car ? car.root : chunk(i);
        if (car) {
          car.shadow.removeFromParent();
          car.driver.removeFromParent();
        }
        model.rotation.y = 2.16;
        model.rotation.x = 0.39;
        const bounds = new T.Box3().setFromObject(model, true);
        const size = bounds.getSize(new T.Vector3());
        const h = Math.max(size.y, (size.x * 112) / 192) * 0.55,
          w = (h * 192) / 112;
        model.position.sub(bounds.getCenter(new T.Vector3()));
        const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 50);
        cam.position.z = 12;
        scene.add(model);
        renderer.setViewport(192 * i, 0, 192, 112);
        renderer.setScissorTest(true);
        renderer.setScissor(192 * i, 0, 192, 112);
        renderer.clear();
        renderer.render(scene, cam);
        scene.remove(model);
      }
      return renderer.domElement.toDataURL('image/webp', 0.94).split(',')[1];
    });
    fs.writeFileSync('scrap/ui/parts.webp', Buffer.from(data, 'base64'));
  } finally {
    await browser.close();
  }
})();

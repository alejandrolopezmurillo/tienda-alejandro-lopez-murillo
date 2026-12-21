"use client";
import { useEffect, useRef, useState } from "react";
import * as T from "three";

// Extend the fabric colour beyond the rear silhouette to cover small seam differences.
function fillEdges(image: HTMLImageElement) {
  const c = document.createElement("canvas");
  const w = (c.width = image.width),
    h = (c.height = image.height);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const colors = new Uint32Array(pixels.data.buffer);
  const queue = new Int32Array(w * h);
  let end = 0;
  for (let i = 0; i < colors.length; i++) {
    if (pixels.data[i * 4 + 3] > 220) queue[end++] = i;
    else colors[i] = 0;
  }
  for (let k = 0; k < end; k++) {
    const i = queue[k];
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (colors[j] === 0 && Math.abs((j % w) - (i % w)) <= 1) {
        colors[j] = colors[i];
        queue[end++] = j;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return c;
}
// Inflate both surfaces using distance to the cutout edge.
function surface(img: HTMLImageElement, back: boolean) {
  const n = 216,
    m = n + 1,
    c = document.createElement("canvas");
  c.width = c.height = m;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 1, 1, n - 1, n - 1);
  const data = ctx.getImageData(0, 0, m, m).data;
  const d = Float32Array.from({ length: m * m }, (_, i) =>
    data[4 * i + 3] > 100 ? n : 0,
  );
  for (const step of [1, -1]) {
    for (let j = 0; j < d.length; j++) {
      const i = step === 1 ? j : d.length - 1 - j;
      if (d[i])
        d[i] = Math.min(
          d[i],
          d[i - step] + 1,
          d[i - step * m] + 1,
          d[i - step * (m + 1)] + 1.414,
          d[i - step * (m - 1)] + 1.414,
        );
    }
  }
  const pos = [],
    uv = [],
    faces = [];
  for (let i = 0; i < d.length; i++) {
    const x = i % m,
      y = Math.floor(i / m),
      u = (x - 1) / (n - 1),
      v = (y - 1) / (n - 1);
    const z = 0.28 * Math.sqrt(1 - Math.exp(-d[i] / 30));
    const scale = Math.min(1, img.height / img.width);
    pos.push(
      (((u - 0.5) * 2 * img.width) / img.height) * scale,
      (1 - v * 2) * scale,
      (back ? -1 : 1) * z,
    );
    uv.push(back ? 1 - u : u, 1 - v);
    if (x < n && y < n && (d[i] || d[i + 1] || d[i + m] || d[i + m + 1]))
      faces.push(i, i + m, i + 1, i + 1, i + m, i + m + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
export default function Viewer({
  src,
  angle,
  rotate,
  open,
}: {
  src: string;
  angle: number;
  rotate: (a: number) => void;
  open: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    draw = useRef<(v: number) => void>(() => {}),
    drag = useRef<{ x: number; a: number } | null>(null);
  const [ready, set] = useState(false);
  useEffect(() => {
    const canvas = ref.current!;
    if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) return;
    set(false);
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-1.09, 1.09, 1.09, -1.09, 0.1, 12);
    cam.position.z = 4;
    const group = new T.Group();
    scene.add(group, new T.AmbientLight(0xffffff, 2.35));
    const light = new T.DirectionalLight(0xffffff, 1.05);
    light.position.set(-2, 3, 5);
    scene.add(light);
    const loader = new T.TextureLoader(),
      map = loader.load(src, () => {
        if (dead) return;
        map.colorSpace = T.SRGBColorSpace;
        const rear = /^\/p[0-4]\.webp$/.test(src)
          ? loader.load(src.replace("/p", "/rear"), (t) => {
              if (dead) return;
              (t as T.Texture).image = fillEdges(t.image);
              t.needsUpdate = true;
              draw.current(current);
            })
          : map;
        rear.colorSpace = T.SRGBColorSpace;
        for (const back of [false, true]) {
          const geo = surface(map.image, back);
          const mat = new T.MeshLambertMaterial({
            map: back ? rear : map,
            side: back ? T.BackSide : T.FrontSide,
            alphaTest: back ? 0 : 0.25,
          });
          group.add(new T.Mesh(geo, mat));
        }
        draw.current = (v) => {
          current = v;
          group.rotation.y = v;
          renderer.render(scene, cam);
        };
        draw.current(current);
        set(true);
      });
    let dead = false,
      current = angle;
    const obs = new ResizeObserver(() => {
      const size = Math.min(1600, canvas.clientWidth * devicePixelRatio);
      renderer.setSize(size, size, false);
      draw.current(current);
    });
    obs.observe(canvas);
    return () => {
      dead = true;
      obs.disconnect();
      map.dispose();
      group.children.forEach((obj) => {
        const mesh = obj as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      });
      renderer.dispose();
      draw.current = () => {};
    };
  }, [src]);
  useEffect(() => draw.current(angle), [angle]);
  return (
    <div
      className="viewer"
      role="button"
      aria-label="Girar producto con las flechas o abrir con Enter"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") open();
        if (e.key.startsWith("Arrow")) {
          e.stopPropagation();
          rotate(angle + (e.key === "ArrowRight" ? 1 : -1) * 0.4);
        }
      }}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, a: angle };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current !== null)
          rotate(drag.current.a + (e.clientX - drag.current.x) * 0.013);
      }}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={(e) => {
        if (drag.current !== null && Math.abs(drag.current.x - e.clientX) < 4)
          open();
        drag.current = null;
      }}
    >
      {!ready && (
        <img
          src={src}
          alt=""
          style={{ transform: "rotateY(" + angle + "rad)" }}
        />
      )}
      <canvas ref={ref} />
    </div>
  );
}

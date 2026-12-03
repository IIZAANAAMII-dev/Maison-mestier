import type * as Three from "three";
import { COUNTER, PLINTH, RIBBON, SHOES, WALL, Y0, knots, ribbonFrames, squircleRect } from "../hero/stand-v4";
import { measurePlanPlate, planPose, ramp, rememberPlanCard, type FramePlan, type PlanRect } from "./plan-cadrage";

/** A measured, low-poly assembly rendered by the gallery camera and its existing context. */
export function mountPlanScene(T: typeof Three, parent: Three.Group) {
  const group = new T.Group(), raised = new T.Group();
  group.name = "Plan de montage du stand";
  group.matrixAutoUpdate = false;
  group.visible = false;
  group.add(raised);
  parent.add(group);
  const materials: Three.Material[] = [];
  const geometries: Three.BufferGeometry[] = [];
  // This stage preserves atlas sRGB values in a linear output buffer. Author
  // the mesh palette in that same space, then bake a soft light into the folds.
  const paintColour = (hex: string) => new T.Color().setHex(parseInt(hex.slice(1), 16), T.LinearSRGBColorSpace);
  const solid = (color: string) => {
    const m = new T.MeshBasicMaterial({ color: paintColour(color), vertexColors: true, side: T.DoubleSide, transparent: true, toneMapped: false });
    materials.push(m); return m;
  };
  const stone = solid("#ad9e89"), joint = solid("#4b433d"), ivory = solid("#d5c5ab");
  const lacquer = solid("#a83b31"), brass = solid("#c59c6a");
  const ink = new T.LineBasicMaterial({ color: paintColour("#d4b995"), transparent: true, toneMapped: false });
  materials.push(ink);
  function mesh(g: Three.BufferGeometry, m: Three.Material, holder: Three.Group, name: string, edges = false) {
    if (!g.hasAttribute("normal")) g.computeVertexNormals();
    const normal = g.getAttribute("normal"), colors = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      const light = .55 + .43 * Math.max(0, normal.getY(i) * .82 + normal.getZ(i) * .44 - normal.getX(i) * .36);
      colors.set([light, light, light], i * 3);
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    const object = new T.Mesh(g, m);
    object.name = name; object.frustumCulled = false; object.renderOrder = 30;
    geometries.push(g); holder.add(object);
    if (edges) {
      const outline = new T.EdgesGeometry(g, 22);
      const line = new T.LineSegments(outline, ink);
      line.frustumCulled = false; line.renderOrder = 31; object.add(line); geometries.push(outline);
    }
    return object;
  }
  function box(w: number, h: number, d: number, x: number, y: number, z: number, mat: Three.Material, label: string) {
    const object = mesh(new T.BoxGeometry(w, h, d), mat, raised, label, true);
    object.position.set(x, y, z); return object;
  }
  const outline = new T.Shape(squircleRect(PLINTH.w, PLINTH.d, PLINTH.r, PLINTH.n, 8).map(([x,y]) => new T.Vector2(x,y)));
  const slab = new T.ExtrudeGeometry(outline, { depth: PLINTH.slab, bevelEnabled: false, steps: 1 });
  slab.rotateX(-Math.PI / 2); slab.translate(PLINTH.cx, -PLINTH.slab, PLINTH.cz);
  mesh(slab, stone, group, "Dalle de travertin", true);
  // The feet and the wall frame are the actual fixing dimensions specified by the stand model.
  for (const shoe of Object.values({ leg: SHOES.leg, loop: SHOES.loop })) {
    const foot = box(shoe.l, shoe.t, shoe.w, shoe.at[0], shoe.t / 2, shoe.at[2], brass, "Pied en laiton du portique");
    foot.rotation.y = Math.atan2(-shoe.along[2], shoe.along[0]);
  }
  const bodyHeight = COUNTER.h - COUNTER.top - COUNTER.toe;
  box(COUNTER.w, bodyHeight, COUNTER.d, COUNTER.cx, COUNTER.toe + bodyHeight / 2, COUNTER.cz, ivory, "Corps du comptoir");
  box(COUNTER.w + 2 * COUNTER.overhang, COUNTER.top, COUNTER.d + 2 * COUNTER.overhang, COUNTER.cx, COUNTER.h - COUNTER.top / 2, COUNTER.cz, lacquer, "Plateau laqué");
  box(WALL.w, WALL.top - WALL.bottom, WALL.t, WALL.cx, (WALL.top + WALL.bottom) / 2 - Y0, WALL.cz, joint, "Mur d’image");

  const f = ribbonFrames(T, { points: RIBBON.points, segments: 56 });
  const positions: number[] = [], indices: number[] = [];
  const across = new T.Vector3(), cross = new T.Vector3(), vertex = new T.Vector3();
  for (let i = 0; i < f.points.length; i++) {
    const u = i / (f.points.length - 1), twist = knots(RIBBON.twist, u);
    cross.crossVectors(f.tangents[i], f.normals[i]);
    across.copy(f.normals[i]).multiplyScalar(Math.cos(twist)).addScaledVector(cross, Math.sin(twist));
    for (const side of [-.5, .5]) {
      vertex.copy(f.points[i]).addScaledVector(across, side * knots(RIBBON.width, u));
      positions.push(vertex.x, vertex.y - Y0, vertex.z);
    }
    if (i) { const a = (i - 1) * 2; indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const band = new T.BufferGeometry();
  band.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  band.setIndex(indices);
  mesh(band, lacquer, raised, "Ruban du portique");
  const counterColour = paintColour("#d5c5ab"), counterLight = paintColour("#fff1dc");
  const wallColour = paintColour("#4b433d"), wallLight = paintColour("#b79c82");
  const projection = new T.Matrix4(), parentInverse = new T.Matrix4();
  const plate = document.querySelector<HTMLElement>("#essentiels .ne-map");
  const stage = document.querySelector<HTMLElement>(".home-reel-stage");

  return {
    draw(frame: FramePlan, camera: Three.Camera, width: number, height: number, card: PlanRect | null) {
      rememberPlanCard(card);
      const stageRect = stage?.getBoundingClientRect();
      const rect = plate && stageRect ? measurePlanPlate(plate, stageRect) : { x: width * .05, y: height * .26, w: width * .42, h: height * .45 };
      const pose = planPose(frame, width, height, rect, card);
      group.visible = frame.exit > .12 && frame.studyEntry < 1;
      if (group.visible) {
        const m = pose.floor;
        // The model remains three-dimensional. Register its orthographic technical
        // projection in the current perspective camera's clip space. Z is retained
        // for occlusion of the floor, ribbon, counter and the rear wall.
        const px = 2 / width, py = -2 / height;
        const ex = m.a * 328 + m.c * 244 + m.e, ey = m.b * 328 + m.d * 244 + m.f;
        projection.set(
          px*m.a*80, 0, px*m.c*80, px*ex-1,
          py*m.b*80, py*pose.yPerMetre, py*m.d*80, py*ey+1,
          -.008, -.035, -.015, -.35,
          0, 0, 0, 1,
        );
        parent.updateWorldMatrix(true, false);
        parentInverse.copy(parent.matrixWorld).invert();
        group.matrix.copy(parentInverse).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse).multiply(projection);
        group.matrixWorldNeedsUpdate = true;
        raised.scale.y = Math.max(.015, pose.raise);
        const opacity = ramp(.16, .46, frame.exit) * (1 - ramp(.25, 1, frame.studyEntry));
        materials.forEach(m => { m.opacity = opacity; });
        // Move the light to the component discussed by the current note.
        ivory.color.copy(counterColour).lerp(counterLight, pose.weights[2]);
        joint.color.copy(wallColour).lerp(wallLight, pose.weights[1]);
      }
      return pose.axo;
    },
    dispose() {
      group.removeFromParent();
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
      rememberPlanCard(null);
    },
  };
}

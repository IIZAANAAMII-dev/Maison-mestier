import type * as Three from "three";
import { PLAN_PRINTS, measurePlanPlate, planCorner, planPose, planSheets, printPresence, rememberPlanCard, type FramePlan, type PlanRect } from "./plan-cadrage";

/** The world's own prints (the bowed sheets below) are off: the chapter lays DOM prints on its paper instead. */
const PRINTS_IN_WORLD = false;

/** Poses the three photographic prints and registers the outgoing hologram
 * in the existing gallery camera without starting another renderer. */
export function mountPlanScene(T: typeof Three, parent: Three.Group) {
  // These are three subdivided photographic prints in the same camera. Local
  // world units are CSS pixels on their rest planes, with Z toward the lens.
  const sheetGeometry = new T.PlaneGeometry(1, 1, 40, 28);
  const stack = new T.Group(); stack.name = "Trois épreuves photographiques"; parent.add(stack);
  const leaves = Array.from({length: 3}, (_,i) => {
    const uniforms = {
      uPhoto: { value: null as Three.Texture | null }, uTile: { value: new T.Vector4(0,0,1,1) },
      uSize: { value: new T.Vector2(1,1) }, uBow: { value: 0 }, uGrey: { value: 1 },
      uAlpha: { value: 0 }, uCorner: { value: 20 }, uSeam: { value: i === 0 ? 1 : 0 }, uTilt: { value: 0 }, uTurn: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      uniforms, side:T.DoubleSide, transparent:true, depthWrite:false, toneMapped:false,
      vertexShader: `
        uniform vec2 uSize;
        uniform float uBow, uTilt, uTurn;
        varying vec2 vPrint;
        varying float vLight;
        void main() {
          vec2 envelope = 4. * uv * (1. - uv);
          float patchHeight = envelope.x * envelope.y;
          float surface = patchHeight;
          float z = uBow * surface;
          vec3 p = vec3(position.xy * uSize, z);
          p.z += p.y * sin(uTilt);
          p.y *= cos(uTilt);
          p.x *= 1. + .26 * (uBow / uSize.x) * envelope.y * envelope.y;
          p.y += .04 * z;
          // a print turning on the desk (phones: the liasse), about its own centre
          p.xy = mat2(cos(uTurn), sin(uTurn), -sin(uTurn), cos(uTurn)) * p.xy;
          // The derivative also vanishes at the edges. Light changes on the
          // printed matter while the shared border preserves its original tone.
          vec2 slope = 4. * uBow * (1. - 2. * uv) * envelope.yx / uSize;
          vLight = clamp(dot(slope, vec2(.23, -.12)), -.09, .09) + .18 * z / uSize.x;
          vPrint = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D uPhoto;
        uniform vec4 uTile;
        uniform vec2 uSize;
        uniform float uGrey, uAlpha, uSeam, uCorner;
        varying vec2 vPrint;
        varying float vLight;
        void main() {
          vec2 uv = clamp(vPrint, vec2(.002), vec2(.998));
          vec3 rgb = texture2D(uPhoto, uTile.xy + uv * uTile.zw).rgb;
          float grey = dot(rgb, vec3(.2126,.7152,.0722));
          rgb = mix(rgb, vec3(grey) * .43, uGrey) * (1. + vLight);
          float rule = (1. - smoothstep(.5, 1.4, vPrint.y * uSize.y)) * uSeam;
          rgb = mix(rgb, vec3(.72,.18,.15), rule);
          vec2 q = abs((vPrint - .5) * uSize) - (.5 * uSize - vec2(uCorner));
          float edge = length(max(q,0.)) + min(max(q.x,q.y),0.) - uCorner;
          float corners = 1. - smoothstep(-.7,.45,edge);
          if(corners < .004) discard;
          gl_FragColor = vec4(rgb, uAlpha * corners);
        }`,
    });
    const object = new T.Mesh(sheetGeometry,material);
    object.matrixAutoUpdate=false; object.frustumCulled=false; object.renderOrder=33;
    object.name="Épreuve " + (i + 1) + " · " + (PLAN_PRINTS[i] ?? ""); stack.add(object);
    return {object,material,uniforms};
  });

  const projection = new T.Matrix4(), parentInverse = new T.Matrix4();
  const plate = document.querySelector<HTMLElement>("#essentiels .ne-map");
  const stage = document.querySelector<HTMLElement>(".home-reel-stage");

  const registration = new T.Matrix4();
  stack.visible = false;
  return {
    setCardPhoto(texture: Three.Texture, uv: Three.Vector4) {
      leaves[0].uniforms.uPhoto.value = texture; leaves[0].uniforms.uTile.value.copy(uv);
    },
    setPlanPhotos(texture: Three.Texture, tiles: readonly Three.Vector4[]) {
      leaves.forEach((leaf,i) => {
        if (tiles[i]) { leaf.uniforms.uPhoto.value=texture; leaf.uniforms.uTile.value.copy(tiles[i]); }
      });
    },
    draw(frame: FramePlan, camera: Three.Camera, width: number, height: number, card: PlanRect | null) {
      rememberPlanCard(card);
      const stageRect = stage?.getBoundingClientRect();
      const rect = plate && stageRect ? measurePlanPlate(plate, stageRect) : { x: width * .05, y: height * .26, w: width * .42, h: height * .45 };
      const pose = planPose(frame, width, height, rect, card);
      // (no relay since « Trois fenêtres », 6 Dec late: the prints fade under the rising night sheet and the third
      // note is held, as in Essentiels.tsx)
      const print = printPresence(frame.studyEntry, false);
      // « Nos essentiels » on paper (6 Dec): the prints are the chapter's own DOM prints, laid on the vergé above
      // this canvas (Essentiels.tsx), in the world as in the fallback. The world only keeps the card's place (above)
      // and the drawing's pose for its points; it draws no print any more.
      stack.visible = PRINTS_IN_WORLD && frame.exit > 0 && print > .002;
      if (stack.visible) {
        parent.updateWorldMatrix(true, false); parentInverse.copy(parent.matrixWorld).invert();
        registration.copy(parentInverse).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      }
      if (stack.visible) {
        const poses = planSheets(frame.plan,width,height,frame.exit,card,false);
        leaves.forEach(({object,uniforms},i) => {
          const s=poses[i], fade = print;
          object.visible=!!uniforms.uPhoto.value && s.alpha*fade>.002;
          if (!object.visible) return;
          uniforms.uSize.value.set(s.w,s.h); uniforms.uBow.value=s.bow;
          uniforms.uGrey.value=s.shade; uniforms.uAlpha.value=s.alpha*fade;
          uniforms.uTilt.value=s.tilt; uniforms.uTurn.value=s.turn ?? 0;
          uniforms.uCorner.value=planCorner(s.w,s.h,width < 768);
          uniforms.uSeam.value=i === 0 ? 1 - Math.min(1, frame.exit * 1.4) : 0;
          const cx=(2*s.x+s.w)/width-1, cy=1-(2*s.y+s.h)/height, f=s.w*1.05;
          projection.set(2/width,0,-cx/f,cx, 0,2/height,-cy/f,cy, 0,0,-.1/f,-.43, 0,0,-1/f,1);
          object.matrix.copy(registration).multiply(projection); object.matrixWorldNeedsUpdate=true;
          // The plane nearest the lens is drawn above the glancing prints.
          object.renderOrder = 33 + Math.round(10 * (1 - s.shade)) + (s.lift ? 12 : 0);
        });
      }
      return pose.axo;
    },
    dispose() {
      stack.removeFromParent(); leaves.forEach(leaf => leaf.material.dispose());
      sheetGeometry.dispose();
      rememberPlanCard(null);
    },
  };
}

import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{B as t,I as n,L as r,U as i}from"./index-C7-ppuW-.js";import{W as a,d as o,et as s,h as c,m as l,nt as u,y as d}from"./three-BxKNth5d.js";import{c as f}from"./webgl-Dv9PYlE9.js";var p=e(u(),1);function m({onReady:e}){let t=(0,p.useRef)(!1);return o(({gl:n})=>{t.current||f(n)||(t.current=!0,requestAnimationFrame(()=>e?.()))}),null}function h({onReady:e}){return(0,p.useEffect)(()=>e?.(),[e]),null}var g=s();function _({look:e=`traditional`,radius:s=45}){let c=(0,p.useMemo)(()=>new a({uniforms:{...t,uAudioScale:{value:0},uCenter:{value:new d(n.traditional.atmosphere.center)},uEdge:{value:new d(n.traditional.atmosphere.edge)},uAccent:{value:new d(n.traditional.atmosphere.accent)},uRays:{value:1}},vertexShader:`
          varying vec3 vDir;
          varying vec3 vLtaLocal;
          varying float vAudioGlow;
          void main() {
            vDir = position;
            vLtaLocal = position;
            vAudioGlow = 0.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,fragmentShader:`
          ${r?`#define LTA_LOW`:``}
          ${i}
          uniform vec3 uCenter;
          uniform vec3 uEdge;
          uniform vec3 uAccent;
          uniform float uRays;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float r = acos(clamp(-d.z, -1.0, 1.0)); // 0 = straight behind the artwork
            vec3 col = mix(uCenter, uEdge, smoothstep(0.0, 1.25, r));
            #ifndef LTA_LOW
              float ang = atan(d.y, d.x);
              float rays = pow(max(0.0, sin(ang * 9.0 + uFlowTime * 0.05) * sin(ang * 5.0 - uFlowTime * 0.035)), 2.0);
              rays *= exp(-r * 1.6) * uRays;
              float haze = 0.5 + 0.5 * sin(d.x * 6.0 + uFlowTime * 0.07) * sin(d.y * 5.0 - uFlowTime * 0.05);
              col += uAccent * (rays * (0.12 + uAudioGlow * 0.22) + haze * 0.03 * (1.0 - smoothstep(0.0, 1.5, r)));
            #endif
            col += uAccent * exp(-r * 3.0) * (0.05 + uAudioGlow * 0.1 + uBeat * 0.08);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,side:1,depthWrite:!1}),[]);(0,p.useEffect)(()=>()=>c.dispose(),[c]);let l=(0,p.useMemo)(()=>{let t=(n[e]??n.traditional).atmosphere;return{center:new d(t.center),edge:new d(t.edge),accent:new d(t.accent)}},[e]);return o((e,t)=>{let n=1-Math.exp(-3*t),r=c.uniforms;r.uCenter.value.lerp(l.center,n),r.uEdge.value.lerp(l.edge,n),r.uAccent.value.lerp(l.accent,n)}),(0,g.jsx)(`mesh`,{material:c,renderOrder:-10,frustumCulled:!1,children:(0,g.jsx)(`sphereGeometry`,{args:[s,48,24]})})}function v({count:e=1400,radius:n=7,height:r=10}){let i=(0,p.useMemo)(()=>{let t=new Float32Array(e*3),i=new Float32Array(e);for(let a=0;a<e;a++){let e=.6+Math.sqrt(Math.random())*n,o=Math.random()*Math.PI*2;t[a*3]=Math.cos(o)*e,t[a*3+1]=(Math.random()-.5)*r,t[a*3+2]=Math.sin(o)*e*.45-.5,i[a]=Math.random()}let a=new c;return a.setAttribute(`position`,new l(t,3)),a.setAttribute(`aSeed`,new l(i,1)),a},[e,n,r]),s=(0,p.useMemo)(()=>new a({uniforms:{uT:{value:0},uH:{value:r},uPx:{value:1},uSparkle:t.uSparkle,uBeat:t.uBeat,uRoyal:t.uRoyal,uNeon:t.uNeon},vertexShader:`
          uniform float uT;
          uniform float uH;
          uniform float uPx;
          uniform float uSparkle;
          uniform float uBeat;
          attribute float aSeed;
          varying float vA;
          varying float vSeed;
          void main() {
            vec3 p = position;
            p.y = mod(p.y + uH * 0.5 + uT * (0.08 + aSeed * 0.12), uH) - uH * 0.5;
            float a = uT * (0.03 + aSeed * 0.04);
            float c = cos(a), s = sin(a);
            p.xz = mat2(c, -s, s, c) * p.xz;
            p.x += sin(uT * 0.5 + aSeed * 40.0) * 0.08;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float flick = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (1.5 + aSeed * 4.0) + aSeed * 60.0), 3.0);
            float edge = smoothstep(0.5, 0.35, abs(p.y) / uH); // fade at top & bottom
            vA = flick * edge * (0.55 + uSparkle * 1.2 + uBeat * 0.8);
            vSeed = aSeed;
            gl_PointSize = uPx * (14.0 + aSeed * 22.0) / -mv.z;
          }
        `,fragmentShader:`
          uniform float uRoyal;
          uniform float uNeon;
          varying float vA;
          varying float vSeed;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float g = pow(smoothstep(0.5, 0.0, d), 2.4);
            if (g * vA < 0.01) discard;
            vec3 gold = mix(vec3(1.0, 0.78, 0.36), vec3(1.0, 0.92, 0.65), vSeed);
            gold = mix(gold, vec3(1.0, 0.7, 0.25), uRoyal * 0.5);
            gold = mix(gold, vec3(0.5, 1.0, 0.95), uNeon * 0.35);
            gl_FragColor = vec4(gold * (0.8 + g), g * vA);
          }
        `,transparent:!0,depthWrite:!1,blending:2}),[r]);return(0,p.useEffect)(()=>()=>i.dispose(),[i]),(0,p.useEffect)(()=>()=>s.dispose(),[s]),o((e,n)=>{s.uniforms.uT.value+=n*t.uMotion.value,s.uniforms.uPx.value=Math.min(e.viewport.dpr,2)*3}),(0,g.jsx)(`points`,{geometry:i,material:s,frustumCulled:!1})}export{h as i,_ as n,m as r,v as t};
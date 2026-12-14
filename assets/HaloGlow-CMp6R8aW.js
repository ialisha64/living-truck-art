import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{B as t}from"./index-C7-ppuW-.js";import{W as n,d as r,et as i,h as a,m as o,nt as s,y as c}from"./three-BxKNth5d.js";var l=e(s(),1),u=i(),d=`
  uniform float uT;
  uniform float uSwirl;
  uniform float uSize;
  uniform float uBeat;
  uniform float uSparkle;
  uniform float uAudio;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aShape;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vShape;

  void main() {
    vec3 p = position;
    float r = length(p.xy);
    // orbit at a per-particle speed; Qawwali adds a graceful swirl, faster near the centre
    float a = uT * aSpeed + uSwirl * (1.6 / max(r, 1.0)) * sign(aSpeed);
    float c = cos(a), s = sin(a);
    p.xy = mat2(c, -s, s, c) * p.xy;
    p.z += sin(uT * 0.6 + aPhase) * 0.25;
    // Dhol: beats push the particles outward in a breath
    p.xy *= 1.0 + uAudio * 0.1 + uBeat * (0.1 + aSize * 0.08);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    vTwinkle = 0.55 + 0.45 * sin(uT * 2.2 + aPhase * 6.0);
    float boost = 1.0 + uAudio * 1.2 + uBeat * 0.9 + uSparkle * (aShape > 0.5 ? 1.2 : 0.4);
    gl_PointSize = uSize * aSize * boost * vTwinkle / -mv.z;
    vColor = aColor;
    vShape = aShape;
  }
`,f=`
  uniform float uSparkle;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vShape;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float shape;
    if (vShape < 0.5) {
      // soft round glow
      shape = pow(smoothstep(0.5, 0.0, d), 2.2);
    } else if (vShape < 1.5) {
      // four-point sparkle star
      float cx = smoothstep(0.07, 0.0, abs(uv.x)) * smoothstep(0.5, 0.0, abs(uv.y));
      float cy = smoothstep(0.07, 0.0, abs(uv.y)) * smoothstep(0.5, 0.0, abs(uv.x));
      shape = max(max(cx, cy), pow(smoothstep(0.22, 0.0, d), 2.0));
    } else {
      // tiny eight-petal flower — an ornamental mote
      float ang = atan(uv.y, uv.x);
      float pr = 0.3 + 0.14 * cos(ang * 8.0);
      shape = smoothstep(pr, pr - 0.07, d) * 0.8 + pow(smoothstep(0.18, 0.0, d), 2.0);
    }
    if (shape < 0.01) discard;
    vec3 col = vColor * (0.6 + shape * 1.5) * (1.0 + uSparkle * 0.6);
    gl_FragColor = vec4(col, shape * vTwinkle);
  }
`;function p({count:e=1500,colors:i,inner:s=2.2,outer:p=8,getLevels:m,size:h=70}){let g=(0,l.useRef)(),_=(0,l.useMemo)(()=>{let t=new Float32Array(e*3),n=new Float32Array(e),r=new Float32Array(e),i=new Float32Array(e),c=new Float32Array(e);for(let a=0;a<e;a++){let e=s+Math.random()**1.6*(p-s),o=Math.random()*Math.PI*2;t[a*3]=Math.cos(o)*e,t[a*3+1]=Math.sin(o)*e,t[a*3+2]=(Math.random()-.5)*4.5;let l=Math.random();c[a]=l<.7?0:l<.88?1:2,n[a]=(.35+Math.random()*1.1)*(c[a]>0?1.8:1),r[a]=(Math.random()<.5?-1:1)*(.02+Math.random()*.08),i[a]=Math.random()*Math.PI*2}let l=new a;return l.setAttribute(`position`,new o(t,3)),l.setAttribute(`aSize`,new o(n,1)),l.setAttribute(`aSpeed`,new o(r,1)),l.setAttribute(`aPhase`,new o(i,1)),l.setAttribute(`aShape`,new o(c,1)),l.setAttribute(`aColor`,new o(new Float32Array(e*3),3)),l},[e,s,p]),v=(0,l.useMemo)(()=>new n({vertexShader:d,fragmentShader:f,uniforms:{uT:{value:0},uSwirl:{value:0},uSize:{value:h},uAudio:{value:0},uBeat:t.uBeat,uSparkle:t.uSparkle},transparent:!0,depthWrite:!1,blending:2}),[h]);return(0,l.useEffect)(()=>()=>_.dispose(),[_]),(0,l.useEffect)(()=>()=>v.dispose(),[v]),(0,l.useEffect)(()=>{let t=_.getAttribute(`aColor`),n=new c;for(let r=0;r<e;r++)n.set(i[r%i.length]),t.setXYZ(r,n.r,n.g,n.b);t.needsUpdate=!0},[i,_,e]),r((e,n)=>{let r=v.uniforms,i=t.uMotion.value;r.uT.value+=n*i,r.uSwirl.value+=n*i*t.uQ.value*.5;let a=m?.(),o=a?.activity??0,s=a?a.energy*o*1.2:0;r.uAudio.value+=(s-r.uAudio.value)*.15,r.uSize.value=h*Math.min(e.viewport.dpr,2)}),(0,u.jsx)(`points`,{ref:g,geometry:_,material:v,frustumCulled:!1})}function m({color:e=`#ff3d8b`,secondary:i=`#18d6c8`,size:a=13,z:o=-1.4,getLevels:s,intensity:d=1}){let f=(0,l.useMemo)(()=>new n({uniforms:{uColor:{value:new c(e)},uColor2:{value:new c(i)},uTime:{value:0},uAudio:{value:0},uIntensity:{value:d}},vertexShader:`
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,fragmentShader:`
          uniform vec3 uColor; uniform vec3 uColor2; uniform float uTime; uniform float uAudio; uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float d = length(p) * 2.0;
            float ang = atan(p.y, p.x);
            float rays = 0.5 + 0.5 * sin(ang * 16.0 + uTime * 0.4);
            float inner = exp(-d * d * 9.0);
            float outer = exp(-d * d * 3.0) * (0.75 + 0.25 * rays);
            vec3 col = uColor * inner * 0.9 + uColor2 * outer * 0.35;
            float a = (inner * 0.55 + outer * 0.35) * (0.75 + uAudio) * uIntensity;
            gl_FragColor = vec4(col, a);
          }
        `,transparent:!0,depthWrite:!1,blending:2,toneMapped:!1}),[]);(0,l.useEffect)(()=>()=>f.dispose(),[f]),(0,l.useEffect)(()=>{f.uniforms.uColor2.value.set(i),f.uniforms.uIntensity.value=d},[e,i,d,f]);let p=(0,l.useMemo)(()=>new c(e),[e]);return r((e,n)=>{let r=f.uniforms;r.uTime.value+=n;let i=s?.();if(!i)return;let a=i.activity??0,o=i.bass*.5*a+(i.dhol??0)*a*i.beat*1.2+(i.qawwali??0)*a*i.vocal*.8;r.uAudio.value+=(o-r.uAudio.value)*.15,r.uColor.value.copy(p).lerp(t.uTint.value,Math.min(1,t.uTintAmt.value*2.5))}),(0,u.jsx)(`mesh`,{"position-z":o,material:f,children:(0,u.jsx)(`planeGeometry`,{args:[a,a]})})}export{p as n,m as t};
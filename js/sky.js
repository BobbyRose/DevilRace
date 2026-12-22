import * as THREE from 'three';
export function makeSky(T) {
  const sun = new THREE.Vector3(...T.sun).normalize(), C = c => new THREE.Color(c);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C(T.top) }, hor: { value: C(T.hor) }, sunC: { value: C(T.sunC) }, cc: { value: C(T.cloudC) }, fogC: { value: C(T.fog) }, sun: { value: sun }, cov: { value: T.cloud }, hell: { value: T.lava ? 1 : 0 }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 d; uniform vec3 top,hor,sunC,cc,fogC,sun; uniform float cov,hell,t;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), m=max(dot(v,sun),0.);
        vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62)); c+=sunC*(pow(m,6.)*.16+pow(m,60.)*.28)*(1.-hell*.5);
        vec2 p=v.xz/(v.y+.13); float q=fb(p*1.15+t*.006), q2=fb(p*1.15+sun.xz*.16+t*.006); float a=smoothstep(1.-cov-.1,1.-cov+.28,q+.12)*smoothstep(.02,.2,v.y);
        float lit=clamp(.62+(q-q2)*2.6,0.,1.); vec3 k=mix(cc*mix(.5,.35,hell),cc*1.12+sunC*.1,lit)+sunC*pow(m,10.)*.4; c=mix(c,k,a*.92);
        if(hell>.5){ float st=step(.9975,h(floor(v.xz/(v.y+.3)*160.))); c+=st*vec3(1.,.6,.4)*(1.-a)*.6; }
        c+=sunC*smoothstep(.9994,.99975,m)*(hell>.5?2.:9.)*(1.-a*.8); c=mix(fogC,c,smoothstep(-.02,.13,v.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); m.frustumCulled = false; m.renderOrder = -10; m.userData.sun = sun; return m;
}

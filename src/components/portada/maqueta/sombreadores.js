// Sombreadores GLSL ES 3.00: [vértices, fragmentos] de cada programa.
// pS mapa de sombra · pB acumula una luz en el mapa de luz · pC promedia · pM maqueta · pF efectos (vidrio, ondas, cono de cámara) · pH y pO contorno del equipo elegido
export const PROGRAMAS = {
  pS: ["layout(location=0) in vec3 p;uniform mat4 V;void main(){gl_Position=V*vec4(p,1.);}", "void main(){}"],
  pB: ["layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 c;out vec3 P,N;void main(){P=p;N=n;gl_Position=vec4(c,0.,1.);}",
    "in vec3 P,N;uniform mat4 V;uniform vec3 D,E;uniform sampler2DShadow T;out vec4 o;void main(){vec3 n=normalize(N);float d=dot(n,D);if(d<=0.)discard;vec4 s=V*vec4(P+n*.016+D*.008,1.);vec3 q=s.xyz*.5+.5;float v=(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1))))?1.:texture(T,q);o=vec4(E*d*v,1.);}"],
  pC: ["void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}", "uniform sampler2D T;uniform float K;out vec4 o;void main(){o=vec4(texelFetch(T,ivec2(gl_FragCoord.xy),0).rgb*K,1.);}"],
  pM: [`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec2 l;layout(location=4) in vec4 m;layout(location=5) in vec2 u;
    uniform mat4 V;uniform vec3 G[3];out vec3 P,N,C;out vec2 L,U;flat out vec4 Q;void main(){P=p+G[int(mod(m.w,10.))];N=n;C=c;L=l;U=u;Q=m;gl_Position=V*vec4(P,1.);}`,
  `in vec3 P,N,C;in vec2 L,U;flat in vec4 Q;uniform sampler2D LM,A1,A2,A3;uniform vec3 O,SD;uniform float EX,PU,SI,LE,OP;uniform vec3 LP,LC;out vec4 o;
    vec3 hom(vec3 x){vec3 a=vec3(.62);return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x));}
    vec3 srgb(vec3 x){return mix(1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,x*12.92,step(x,vec3(.0031308)));}
    float env(vec3 r){float s=smoothstep(-.15,.5,r.y);float v=mix(.28,.95,s);v+=1.6*smoothstep(.72,.86,dot(r,normalize(vec3(.75,.5,.55))));v+=.8*smoothstep(.93,.96,dot(r,normalize(vec3(-.5,.45,.8))));return v;}
    void main(){int t=int(Q.z+.5);vec3 n=normalize(N),v=normalize(O-P),l=texture(LM,L).rgb;
      if(t==9){float g=dot(l,vec3(.3333))/OP;float f=1.-smoothstep(5.6,10.5,length(P.xz*vec2(.92,1.2)));float a=clamp(1.-g,0.,1.)*f*.86;o=vec4(vec3(.055,.065,.12)*a,a);return;}
      vec3 r=reflect(-v,n);float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);float ll=dot(l,vec3(.3333));
      if(t>=1&&t<=3){vec3 s=t==1?texture(A1,U).rgb:t==2?texture(A2,U).rgb:texture(A3,U).rgb;o=vec4(s+fr*.25*env(r),1.);return;}
      vec3 amb=mix(vec3(.17,.165,.16),vec3(.11,.115,.125),n.y*.5+.5);
      vec3 c=C;float e=Q.y;
      if(t==6){c=mix(vec3(.9,.25,.02),C,LE);}
      vec3 col=c*(l+amb);
      vec3 dl=LP-P;float d2=dot(dl,dl);col+=c*LC*max(dot(n,normalize(dl)),0.)/(1.+d2*5.);
      vec3 h=normalize(v+SD);float g=Q.x;
      col+=g*(fr*env(r)*(.35+.65*min(ll,1.))+pow(max(dot(n,h),0.),mix(18.,260.,g))*g*.9*min(ll,1.2));
      if(e>=1.)col=c*1.25;else col+=c*e;
      if(t==7)col+=vec3(1.,.55,.12)*SI*(.5+.9*max(dot(n,v),0.));
      if(t==5&&PU>=0.){float k=fract((U.x-PU)/2.2);float w=smoothstep(.86,.99,k)*step(U.x,PU);col=mix(col,vec3(1.,.93,.8)*1.5,w);}
      o=vec4(srgb(hom(col*EX)),1.);}`],
  pF: ["layout(location=0) in vec4 p;uniform mat4 V;out float a;void main(){a=p.w;gl_Position=V*vec4(p.xyz,1.);}", "in float a;uniform vec4 C;out vec4 o;void main(){float k=a*C.a;o=vec4(C.rgb*k,k);}"],
  // Selección: pH pinta la silueta del equipo elegido (respeta lo que lo tapa) y pO la vuelve una sola línea naranja, suavizada y
  // de ancho fijo en pantalla (R: borde interior y exterior). En m.w va el servicio (decenas) y la pieza que se mueve (unidades).
  pH: ["layout(location=0) in vec3 p;layout(location=4) in vec4 m;uniform mat4 V;uniform vec3 G[3];uniform float ID;flat out float h;void main(){h=abs(floor(m.w/10.+.01)-ID)<.5?1.:0.;gl_Position=V*vec4(p+G[int(mod(m.w,10.))],1.);}", "flat in float h;out vec4 o;void main(){o=vec4(h);}"],
  pO: ["void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}", `uniform sampler2D T,GD,ED;uniform vec2 S,R;uniform float K;out vec4 o;
    float z=1.;
    float m(vec2 d){vec2 q=(gl_FragCoord.xy+d)*S;float v=texture(T,q).r;if(v>.5)z=min(z,texture(ED,q).r);return v;}
    float aro(float r){float a=0.;for(int i=0;i<48;i++){float t=float(i)*.1308997;a=max(a,m(vec2(cos(t),sin(t))*r));}return a;}
    void main(){float a=max(m(vec2(0)),max(aro(R.x*.5),aro(R.x))),b=max(aro((R.x+R.y)*.5),aro(R.y))*(1.-a);if(b<.004||texture(GD,gl_FragCoord.xy*S).r<z-.0005)discard;o=vec4(vec3(.965,.541,.106),1.)*b*K;}`],
};

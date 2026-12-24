// Cómo se ve una persona: una superficie continua trazada por el sombreador a partir de la pose, con la misma luz de la maqueta.
const COMUN = `
  uniform vec3 J[18];uniform mat3 F[6];uniform vec3 B,SD;uniform vec4 G;uniform vec2 OB;
  const vec3 HB=vec3(.66,.97,.66);
  float cap(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r,s,h);}
  float une(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
  vec2 mas(vec2 a,vec2 b){return a.x<b.x?a:b;}
  float bota(vec3 p,int i,vec3 o){vec3 q=(p-o)*F[i];float d=cap(q,vec3(0,-.046,-.045),vec3(0,-.056,.118),.046,.036);d=une(d,cap(q,vec3(0,-.02,0),vec3(0,.07,-.005),.05,.052),.05);return max(d,-(q.y+.09));}
  vec2 mapa(vec3 p){
    vec3 t=(p-J[1])*F[1],z=(p-J[0])*F[0],h=(p-J[2])*F[2];
    vec3 u=vec3(t.xy,t.z*1.22);
    float cad=cap(z,vec3(-.055,-.005,0),vec3(.055,-.005,0),.112,.112);
    float to=cap(u,vec3(-.075,.03,.004),vec3(.075,.03,.004),.122,.122);
    to=une(to,cap(u,vec3(-.045,-.2,0),vec3(.045,-.2,0),.112,.112),.14);
    to=une(to,cap(t,vec3(-.128,.106,-.004),vec3(.128,.106,-.004),.058,.058),.1);
    to=une(to,cad+.004,.05);
    float br=1e3;
    for(int i=0;i<2;i++){int k=9+i*4;br=min(br,une(cap(p,J[k],J[k+1],.058,.047),cap(p,J[k+1],J[k+2],.046,.036),.02));}
    float pi=1e3;
    for(int i=0;i<2;i++){int k=3+i*3;pi=min(pi,une(cap(p,J[k],J[k+1],.088,.062),cap(p,J[k+1],J[k+2]+vec3(0,.03,0),.062,.054),.03));}
    float tr=une(to,pi,.07);
    vec2 r=vec2(min(tr,une(to,br,.035))*.9,br<tr||z.y>.075?1.:z.y>.045?5.:2.);
    float ro=une(length((h-vec3(0,.012,-.006))*vec3(1.08,.95,.96))-.098,length(h-vec3(0,-.058,.02))-.06,.07);
    ro=une(ro,length(h-vec3(0,-.022,.092))-.014,.03);
    ro=min(ro,cap(p,J[1]+F[1][1]*.14-F[1][2]*.01,J[2]-F[2][1]*.05-F[2][2]*.012,.056,.05));
    r=mas(r,vec2(ro,3.));
    for(int i=0;i<2;i++){int k=11+i*4;r=mas(r,vec2(cap(p,J[k],J[k+1],.033,.027),3.));}
    if(G.x>.5){
      vec3 c=h-vec3(0,.038,-.004);c.yz=mat2(.995,-.1,.1,.995)*c.yz;
      float cu=length(c*vec3(1.03,.98,.9))-.122;cu=min(cu,max(length(c*vec3(1.03,.94,.88))-.124,abs(c.x)-.02));cu=max(cu,-c.y);
      float al=length(vec2(max(length((c.xz-vec2(0,.02))*vec2(1.,.84))-.128,0.),c.y-.004))-.0075;
      r=mas(r,vec2(min(cu,al)*.93,4.));
    }else{
      vec3 c=h-vec3(0,.022,-.014);float pe=length(c*vec3(1.03,.95,.94))-.112;
      if(G.y>.5)pe=une(pe,cap(h*vec3(.86,1,1),vec3(0,-.02,-.045),vec3(0,-.125,-.04),.084,.07),.05);
      pe=max(pe,dot(h-vec3(0,.052,.052),vec3(0,-.6,.8)));
      r=mas(r,vec2(pe*.93,4.));
    }
    r=mas(r,vec2(min(bota(p,3,J[5]),bota(p,4,J[8])),5.));
    vec3 q=(p-J[17])*F[5];vec3 g=abs(q)-vec3(OB,.003);
    r=mas(r,vec2(length(max(g,0.))+min(max(g.x,max(g.y,g.z)),0.)-.006,6.));
    return r;}
  vec2 caja(vec3 o,vec3 d){vec3 a=(B-HB-o)/d,b=(B+HB-o)/d,m=min(a,b),n=max(a,b);return vec2(max(max(m.x,m.y),m.z),min(min(n.x,n.y),n.z));}
  float sombra(vec3 o,float k,float t){vec2 l=caja(o,SD);if(l.x>l.y)return 1.;float r=1.;t=max(t,l.x);for(int i=0;i<34;i++){float d=mapa(o+SD*t).x;r=min(r,.5+.5*k*d/t);if(r<0.)break;t+=clamp(abs(d),.012,.09);if(t>l.y)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
  float dentro(float a,float b,float x,float s){return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));}
  /* sol que deja pasar el edificio: adentro solo entra por el vano de la puerta; afuera, la marquesina da sombra */
  float edificio(vec3 p){
    if(p.y>3.||p.x>-1.)return 1.;
    if(p.z<.5){vec3 q=p+SD*max(0.,(.44-p.z)/SD.z);return dentro(-3.48,-2.12,q.x,.05)*(1.-smoothstep(2.15,2.25,q.y));}
    vec3 q=p+SD*max(0.,(2.44-p.y)/SD.y);return 1.-dentro(-3.75,-2.,q.x,.05)*dentro(.45,1.,q.z,.05)*step(p.y,2.42);}`;
const CUERPO = [`uniform mat4 V;uniform vec3 B;out vec3 P;
  const vec3 C[8]=vec3[8](vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,1,1));
  const int I[36]=int[36](0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,1,2,6,1,6,5,0,4,7,0,7,3);
  void main(){P=B+C[I[gl_VertexID]]*vec3(.66,.97,.66);gl_Position=V*vec4(P,1.);}`,
`in vec3 P;uniform mat4 V;uniform vec3 O,K[6];uniform float PX;out vec4 o;${COMUN}
  vec3 hom(vec3 x){vec3 a=vec3(.62);return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a))),step(a,x));}
  vec3 srgb(vec3 x){return mix(1.055*pow(max(x,vec3(1e-5)),vec3(1./2.4))-.055,x*12.92,step(x,vec3(.0031308)));}
  void main(){
    vec3 d=normalize(P-O);vec2 l=caja(O,d);float t=max(l.x,0.),m=1e3,tm=t;bool ok=false;
    for(int i=0;i<72;i++){float s=mapa(O+d*t).x,e=PX*t;if(s/e<m){m=s/e;tm=t;}if(s<e*.12){ok=true;break;}t+=s*.92;if(t>l.y)break;}
    float a=ok?1.:clamp(1.-m,0.,1.);if(a<.02)discard;if(!ok)t=tm;
    vec3 p=O+d*t,n=vec3(0.);vec2 e=vec2(1,-1)*max(.0012,PX*t*.35);float id=0.,ao=1.;
    // Material, normal (4 muestras) y oclusión (3) en UN bucle: cada llamada a mapa() se copia entera al compilar y aquí pesaban 1 s
    // la primera visita. El límite con G.w (siempre 0) impide que el compilador desenrolle el bucle y vuelva a copiarla.
    for(int j=0;j<8+min(0,int(G.w));j++){vec3 k=j==1?e.xyy:j==2?e.yyx:j==3?e.yxy:e.xxx;float h=.035*float(j-4);vec2 s=mapa(p+(j==0?vec3(0.):j<5?k:n*h));
      if(j==0)id=s.y;else if(j<5){n+=k*s.x;if(j==4)n=normalize(n);}else ao-=(h-s.x)*(1.9/float(j-4));}
    ao=clamp(ao,.35,1.);
    vec3 tl=(p-J[1])*F[1],c=K[0];float g=.06;
    if(id<1.5){float rf=smoothstep(.004,.0,abs(tl.y+.075)-.017)*step(abs(tl.x),.2)*step(length(tl.xz),.24);
      float ab=min(cap(p,J[9],J[10],.0,.0),cap(p,J[13],J[14],.0,.0));c=mix(c,K[5],rf*G.z*(ab<.06&&abs(tl.x)>.13?0.:1.));}
    else if(id<2.5)c=K[1];
    else if(id<3.5){c=K[2];g=.12;}
    else if(id<4.5){c=K[3];g=mix(.16,.35,G.x);}
    else if(id<5.5){c=K[4];g=.2;}
    else{vec3 q=(p-J[17])*F[5];c=vec3(.012,.014,.022);g=.5;if(q.z>.004&&abs(q.x)<OB.x-.01&&abs(q.y)<OB.y-.011)c=vec3(.42,.55,.75);}
    float bajo=p.y<3.&&p.x<-1.?1.-smoothstep(-.1,.7,p.z):0.;
    float sol=max(dot(n,SD),0.)*edificio(p);if(sol>0.)sol*=sombra(p+n*.012,14.,.02);
    vec3 luz=vec3(.86,.82,.755)*sol+vec3(1.,1.04,1.12)*(.25+.25*n.y)*ao*(1.-.55*bajo)+vec3(.10,.10,.105)*max(-n.y*.6+.4,0.)*ao+vec3(.2,.18,.15)*bajo*ao;
    vec3 amb=mix(vec3(.17,.165,.16),vec3(.11,.115,.125),n.y*.5+.5)*mix(.6,1.,ao);
    vec3 col=c*(luz+amb);vec3 h=normalize(SD-d);float fr=.04+.96*pow(1.-max(dot(n,-d),0.),5.);
    col+=g*(fr*.45*ao+pow(max(dot(n,h),0.),mix(18.,120.,g))*g*sol);
    vec4 w=V*vec4(p,1.);gl_FragDepth=w.z/w.w*.5+.5;o=vec4(srgb(hom(col*1.13))*a,a);}`];
const PISO = [`uniform mat4 V;uniform vec3 Q[3];out vec3 P;void main(){P=Q[0]+Q[1]*float(gl_VertexID&1)+Q[2]*float(gl_VertexID>>1);gl_Position=V*vec4(P,1.);}`,
`in vec3 P;uniform float HU;out vec4 o;${COMUN}
  void main(){if(HU>.5&&P.x>-3.56&&P.x<-2.04&&P.y<2.28)discard;
    float s=.31*(1.-sombra(P,16.,.015));if(s>0.)s*=edificio(P);float d=length((P-B).xz)<.8?mapa(P).x:1.;s=max(s,.42*(1.-smoothstep(-.01,.075,d)));if(s<.004)discard;o=vec4(vec3(.05,.06,.13)*s,s);}`];


export const FIGURA = { pQ: CUERPO, pR: PISO }; // cuerpo · sombra que deja en el piso y las paredes

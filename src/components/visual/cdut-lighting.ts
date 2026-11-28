/** Fixed exhibit rig: hardware-filtered shadow comparison + multi-style studio lighting.
 * Eight short-range lamps remain resident; zero shader recompilations across mood or style shifts. */
export const shadowFilter = `
#include <shadowmap_pars_fragment>
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
float atlasVisibility(sampler2DShadow image,vec2 size,float strength,float bias,float radius,vec4 coord){
 vec3 p=coord.xyz/coord.w; p.z+=bias;
 if(p.z>1. || any(lessThan(p.xy,vec2(0.))) || any(greaterThan(p.xy,vec2(1.)))) return 1.;
 return mix(1.,texture(image,p),strength);
}
#define getShadow atlasVisibility
#endif`

const irradiance = `
#if NUM_DIR_LIGHTS == 2 && NUM_DIR_LIGHT_SHADOWS == 1 && NUM_HEMI_LIGHTS == 1
 DirectionalLightShadow sh=directionalLightShadows[0];
 float sunVis=receiveShadow?getShadow(directionalShadowMap[0],sh.shadowMapSize,sh.shadowIntensity,sh.shadowBias,sh.shadowRadius,vDirectionalShadowCoord[0]):1.;
 float ndl0=max(dot(normal,directionalLights[0].direction),0.);
 float ndl1=max(dot(normal,directionalLights[1].direction),0.);
 vec3 paintLight=getHemisphereLightIrradiance(hemisphereLights[0],normal)
 + directionalLights[0].color*ndl0*sunVis
 + directionalLights[1].color*ndl1;
 if(uStyle>.5 && uStyle<1.5){
   // LEGO glossy ABS specular highlight + crisp studio bounce
   vec3 viewDir=normalize(vViewPosition);
   vec3 halfV=normalize(directionalLights[0].direction+viewDir);
   float spec=pow(max(dot(normal,halfV),0.),44.)*sunVis;
   totalEmissiveRadiance+=vec3(1.0,.99,.97)*spec*(.12+.12*step(5.5,vInfo.y));
 }else if(uStyle>2.5 && uStyle<3.5){
   // Shinkai / Ghibli 3-band Cel Quantization with cool violet-sky shadow tint
   float litVal=ndl0*sunVis;
   float band=smoothstep(.16,.21,litVal)*.58 + smoothstep(.58,.64,litVal)*.42;
   vec3 shTint=mix(vec3(.44,.52,.84),vec3(.42,.24,.48),uTw);
   vec3 hiTint=mix(vec3(1.16,1.12,1.02),vec3(1.36,.84,.58),uTw);
   vec3 rimTint=mix(vec3(.88,.96,1.12),vec3(1.32,.66,.54),uTw);
   paintLight=mix(shTint*1.25, hiTint*2.35, band) + rimTint*smoothstep(.45,.75,ndl1)*.42;
 }else if(uStyle>3.5 && uStyle<4.5){
   // Paper-cut museum shadowbox: warm soft matte bounce + subtle warm rim
   paintLight=mix(paintLight, paintLight*vec3(1.06,1.01,.93), .65);
 }else if(uStyle>4.5 && uStyle<5.5){
   // Cyber Hologram: low diffuse so glowing wireframe & lidar scanline dominate
   paintLight=paintLight*.28 + vec3(.06,.20,.28);
 }else if(uStyle>6.5){
   // Snow globe: crisp icy-blue shadow fill + sparkling snow highlight
   vec3 viewDir=normalize(vViewPosition);
   vec3 halfV=normalize(directionalLights[0].direction+viewDir);
   float frostSpec=pow(max(dot(normal,halfV),0.),28.)*sunVis*smoothstep(.55,.85,vWorldNormal.y);
   totalEmissiveRadiance+=vec3(.85,.94,1.0)*frostSpec*.12;
 }
 if(uTw>.002 && neutral<.5){
  for(int j=0;j<NUM_POINT_LIGHTS;j++){vec3 vecL=pointLights[j].position+vViewPosition;
   float len=length(vecL); if(len<pointLights[j].distance)
    paintLight+=pointLights[j].color*max(dot(normal,vecL/max(len,.001)),0.)*getDistanceAttenuation(len,pointLights[j].distance,pointLights[j].decay);}
 }
 reflectedLight.directDiffuse=paintLight*BRDF_Lambert(diffuseColor.rgb);
#else
 #include <lights_fragment_begin>
 #include <lights_fragment_maps>
 #include <lights_fragment_end>
#endif`

export const studioLight = (source: string) =>
  source
    .replace('#include <shadowmap_pars_fragment>', shadowFilter)
    .replace(
      /#include <lights_fragment_begin>\s*#include <lights_fragment_maps>\s*#include <lights_fragment_end>/,
      irradiance,
    )

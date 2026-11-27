/** Fixed exhibit rig: a hardware-filtered depth comparison per fragment. The
 * seven short-range lamps remain resident, but contribute no BRDF work in day.
 * There is no render-target switch or material replacement during a mood change. */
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
 vec3 paintLight=getHemisphereLightIrradiance(hemisphereLights[0],normal)
 + directionalLights[0].color*max(dot(normal,directionalLights[0].direction),0.)*sunVis
 + directionalLights[1].color*max(dot(normal,directionalLights[1].direction),0.);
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

// Use the exact same world-vertical drop for colour and shadow passes,
// including rotated or non-uniformly scaled studs on pitched roofs.
export const buildWave = `
  vBuildVis=1.;
  if(uStyle>.5 && uStyle<1.5 && uBuild<.999){
    vBuildVis=clamp((uBuild*1.26-clamp((_wp.y+.30)/1.70,0.,1.))*5.5,0.,1.);
    float drop=pow(1.-vBuildVis,3.)*.72;
    #ifdef USE_INSTANCING
      mat3 axes=mat3(instanceMatrix);
      transformed+=vec3(axes[0].y,axes[1].y,axes[2].y)*drop /
        max(vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])),vec3(1.e-12));
    #else
      transformed.y+=drop;
    #endif
  }
`

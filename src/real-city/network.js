/** Precomputed inferred crossing corridors only; never turns all roadbeds into pedestrian space. */
export function crossingScenario(environment,enabled){
 if(!environment.urban)throw new Error('Real City required.');const next=structuredClone(environment);next.urban.crossingsEnabled=!!enabled;next.urban.crossingScenario=enabled?'hypothetical-connected':'verified-only-conservative';next.name='Morningside Heights · '+(enabled?'HYPOTHETICAL connected crossings':'verified-only conservative');
 next.urban.hypotheticalEdits=next.urban.hypotheticalEdits.filter(e=>e.type!=='crossing-network');if(enabled)next.urban.hypotheticalEdits.push({type:'crossing-network',changedCells:[],status:'Explicit hypothetical inferred corridors; no verified crossing polygons acquired.'});return next;
}

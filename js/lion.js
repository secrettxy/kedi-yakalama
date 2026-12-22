export const LION_DEN = Object.freeze({ x: 0, z: 52, radius: 15, leash: 12 });
export const LION_RECOVERY_MS = 120000;

export function buildLionDen(scene, addBox, colliders) {
    const THREE = window.THREE;
    function addRockCollider(mesh) {
        mesh.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(mesh);
        colliders.push({
            type:'box', x:(bounds.min.x+bounds.max.x)/2, z:(bounds.min.z+bounds.max.z)/2,
            halfW:(bounds.max.x-bounds.min.x)/2, halfD:(bounds.max.z-bounds.min.z)/2,
            bottomY:Math.max(0,bounds.min.y), topY:bounds.max.y
        });
        mesh.castShadow=true;mesh.receiveShadow=true;
    }
    const sand = new THREE.Mesh(new THREE.CircleGeometry(16, 48),
        new THREE.MeshStandardMaterial({ color: 0xb9914d, roughness: 1 }));
    sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0.025, 52); sand.receiveShadow = true; scene.add(sand);
    // İki duvar ve üst kaya, önü açık bir in oluşturur.
    addBox(-5, 61, 3, 6, 7, 0x685347);
    addBox(5, 61, 3, 6, 7, 0x685347);
    addBox(0, 64, 8, 6, 2, 0x57483e);
    const roof = new THREE.Mesh(new THREE.DodecahedronGeometry(6, 0),
        new THREE.MeshStandardMaterial({ color: 0x756052, roughness: 1 }));
    roof.scale.set(1.25, 0.35, 0.8); roof.position.set(0, 6.2, 61); scene.add(roof); addRockCollider(roof);
    for (const [x,z,scale] of [[-12,46,2],[12,48,2.4],[-11,57,1.7],[11,59,2]]) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(scale,0),
            new THREE.MeshStandardMaterial({ color: 0x8a6d4e, roughness: 1 }));
        rock.position.set(x,scale*0.6,z); scene.add(rock); addRockCollider(rock);
    }
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#261b10';ctx.fillRect(0,0,512,128);
    ctx.fillStyle='#fcd34d';ctx.font='bold 38px sans-serif';ctx.textAlign='center';
    ctx.fillText('ASLAN İNİ · ATEŞ / TAŞ',256,76);
    const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas)}));
    sign.position.set(0,4,43);sign.scale.set(9,2.25,1);scene.add(sign);
}

export function lionDirection(cat, player, elapsed) {
    const p=cat.group.position;
    const playerInDen=Math.hypot(player.x-LION_DEN.x,player.z-LION_DEN.z)<LION_DEN.radius+3;
    const target=playerInDen ? player : {
        x:LION_DEN.x+Math.sin(elapsed*0.3)*4,
        z:LION_DEN.z+Math.cos(elapsed*0.3)*3
    };
    const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
    if(dist<1) return {x:0,z:0,aggressive:playerInDen};
    const homeDist=Math.hypot(p.x-LION_DEN.x,p.z-LION_DEN.z);
    if(homeDist>=LION_DEN.leash &&
        dx*(p.x-LION_DEN.x)+dz*(p.z-LION_DEN.z)>0) {
        return {x:(LION_DEN.x-p.x)/homeDist,z:(LION_DEN.z-p.z)/homeDist,aggressive:playerInDen};
    }
    return {x:dx/dist,z:dz/dist,aggressive:playerInDen};
}

// Merkez–Aslan İni patikası ve çayırın dış kenarlarındaki çevre kümeleri.
export const EDGE_GROVES = [
    [-48,-37],[-14,-58],[22,-55],[52,-30],[60,7],
    [48,32],[-49,29],[-61,3],[-40,48],[32,51]
];
export const PATH_POINTS = Array.from({length:49},(_,i)=>{
    const t=i/48;
    return {x:Math.sin(t*Math.PI)*3.5,z:5.8+t*38.2};
});

export function buildLandscape(scene, colliders) {
    const THREE=window.THREE;
    // Tek parça şerit: parçalar arası boşluk ve üst üste binen yüzey yok.
    const positions=[], uv=[], indices=[];
    PATH_POINTS.forEach((p,i)=>{
        const before=PATH_POINTS[Math.max(0,i-1)], after=PATH_POINTS[Math.min(48,i+1)];
        const dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz);
        const nx=dz/length*1.8,nz=-dx/length*1.8;
        positions.push(p.x-nx,0.045,p.z-nz,p.x+nx,0.045,p.z+nz);
        uv.push(0,i/5,1,i/5);
        if(i<48){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
    });
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#b99b68';ctx.fillRect(0,0,128,128);
    let seed=20261222;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<850;i++){
        ctx.fillStyle=i%3===0?'#9e8356':i%3===1?'#c8ad7c':'#ad9061';
        ctx.fillRect(random()*128,random()*128,1+random()*3,1+random()*2);
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    const path=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
        map:texture,roughness:1,side:THREE.DoubleSide
    }));
    path.receiveShadow=true;scene.add(path);

    const trunkGeometry=new THREE.CylinderGeometry(0.42,0.62,1,8);
    const leafGeometry=new THREE.ConeGeometry(2.5,4,8);
    const rockGeometry=new THREE.DodecahedronGeometry(1,0);
    const trunkMaterial=new THREE.MeshStandardMaterial({color:0x725138,roughness:1});
    const leafMaterials=[0x42723d,0x587f42,0x356b48].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
    const rockMaterial=new THREE.MeshStandardMaterial({color:0x888576,roughness:1});
    const patchGeometry=new THREE.CircleGeometry(6,20);
    const patchMaterial=new THREE.MeshStandardMaterial({color:0x9dbd72,roughness:1});
    EDGE_GROVES.forEach(([cx,cz],group)=>{
        const patch=new THREE.Mesh(patchGeometry,patchMaterial);
        patch.rotation.x=-Math.PI/2;patch.position.set(cx,0.012,cz);patch.receiveShadow=true;scene.add(patch);
        [[-2,-1],[1,2],[3,-2]].forEach(([ox,oz],i)=>{
            const x=cx+ox,z=cz+oz,height=3.5+((group+i)%3)*0.6;
            const trunk=new THREE.Mesh(trunkGeometry,trunkMaterial);
            trunk.scale.y=height;trunk.position.set(x,height/2,z);trunk.castShadow=true;scene.add(trunk);
            const leaves=new THREE.Mesh(leafGeometry,leafMaterials[(group+i)%3]);
            leaves.position.set(x,height+1,z);leaves.castShadow=true;scene.add(leaves);
            colliders.push({type:'cyl',x,z,r:0.62,topY:height});
        });
        [[-3,3],[0,-3]].forEach(([ox,oz],i)=>{
            const size=1.1+((group+i)%3)*0.25;
            const rock=new THREE.Mesh(rockGeometry,rockMaterial);
            rock.scale.set(size,size*0.85,size*1.1);
            rock.position.set(cx+ox,size*0.55,cz+oz);
            rock.rotation.y=group*0.63+i;
            rock.castShadow=rock.receiveShadow=true;scene.add(rock);rock.updateMatrixWorld(true);
            const bounds=new THREE.Box3().setFromObject(rock);
            colliders.push({type:'box',x:(bounds.min.x+bounds.max.x)/2,z:(bounds.min.z+bounds.max.z)/2,
                halfW:(bounds.max.x-bounds.min.x)/2,halfD:(bounds.max.z-bounds.min.z)/2,
                topY:bounds.max.y,bottomY:Math.max(0,bounds.min.y)});
        });
    });
}

export function drawLandscapeRadar(ctx,cx,cy,scale) {
    ctx.save();ctx.strokeStyle='#c4a574';ctx.lineWidth=2.2;
    ctx.beginPath();
    PATH_POINTS.forEach((p,i)=>{if(i===0)ctx.moveTo(cx+p.x*scale,cy+p.z*scale);else ctx.lineTo(cx+p.x*scale,cy+p.z*scale);});
    ctx.stroke();
    ctx.fillStyle='rgba(74,135,69,0.65)';
    for(const [x,z] of EDGE_GROVES){ctx.beginPath();ctx.arc(cx+x*scale,cy+z*scale,4,0,Math.PI*2);ctx.fill();}
    ctx.restore();
}

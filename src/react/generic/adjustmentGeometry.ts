import { rad } from 'roavatar-renderer';
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

let positionLines: undefined | THREE.Object3D[] = undefined
let rotationLines: undefined | THREE.Object3D[] = undefined
let scaleLines: undefined | THREE.Object3D[] = undefined

const L_SIZE = 1
const L_OPAC = 0.5
const L_BLU_OPAC = 1
const L_CIRCPOINTS = 32

const C_RADIUS = 0.075
const C_HEIGHT = C_RADIUS * 3
const C_SEGMENTS = 16

const RED = 0xd42327
const GREEN = 0x08a84b
const BLUE = 0x0f5ff3

export function getPositionLines(): THREE.Object3D[] {
    if (!positionLines) {
        const coneGeometry = new THREE.ConeGeometry(C_RADIUS, C_HEIGHT, C_SEGMENTS)

        //x
        const xPoints = [new THREE.Vector3(-L_SIZE, 0, 0), new THREE.Vector3(L_SIZE, 0, 0)]
        const xGeometry = new LineGeometry().setFromPoints(xPoints)
        const xMesh = new Line2(xGeometry, new LineMaterial({color: RED, linewidth: 5}))
        const xMeshUnder = new Line2(xGeometry, new LineMaterial({color: RED, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))
        
        const xConeMaterial = new THREE.MeshBasicMaterial({color: RED})
        const xConeMaterialUnder = new THREE.MeshBasicMaterial({color: RED, opacity: L_OPAC, transparent: true, depthTest: false})
        const xConeMesh = new THREE.Mesh(coneGeometry, xConeMaterial)
        xConeMesh.position.set(-L_SIZE, 0, 0)
        xConeMesh.rotateZ(rad(90))

        const xConeMeshUnder = new THREE.Mesh(coneGeometry, xConeMaterialUnder)
        xConeMeshUnder.position.set(-L_SIZE, 0, 0)
        xConeMeshUnder.rotateZ(rad(90))

        //y
        const yPoints = [new THREE.Vector3(0, -L_SIZE, 0), new THREE.Vector3(0, L_SIZE, 0)]
        const yGeometry = new LineGeometry().setFromPoints(yPoints)
        const yMesh = new Line2(yGeometry, new LineMaterial({color: GREEN, linewidth: 5}))
        const yMeshUnder = new Line2(yGeometry, new LineMaterial({color: GREEN, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        const yConeMaterial = new THREE.MeshBasicMaterial({color: GREEN})
        const yConeMaterialUnder = new THREE.MeshBasicMaterial({color: GREEN, opacity: L_OPAC, transparent: true, depthTest: false})
        const yConeMesh = new THREE.Mesh(coneGeometry, yConeMaterial)
        yConeMesh.position.set(0, L_SIZE, 0)

        const yConeMeshUnder = new THREE.Mesh(coneGeometry, yConeMaterialUnder)
        yConeMeshUnder.position.set(0, L_SIZE, 0)

        //z
        const zPoints = [new THREE.Vector3(0, 0, -L_SIZE), new THREE.Vector3(0, 0, L_SIZE)]
        const zGeometry = new LineGeometry().setFromPoints(zPoints)
        const zMesh = new Line2(zGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const zMeshUnder = new Line2(zGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        const zConeMaterial = new THREE.MeshBasicMaterial({color: BLUE})
        const zConeMaterialUnder = new THREE.MeshBasicMaterial({color: BLUE, opacity: L_OPAC, transparent: true, depthTest: false})
        const zConeMesh = new THREE.Mesh(coneGeometry, zConeMaterial)
        zConeMesh.position.set(0, 0, -L_SIZE)
        zConeMesh.rotateX(rad(-90))

        const zConeMeshUnder = new THREE.Mesh(coneGeometry, zConeMaterialUnder)
        zConeMeshUnder.position.set(0, 0, -L_SIZE)
        zConeMeshUnder.rotateX(rad(-90))

        const group = new THREE.Group()
        group.add(xMesh, yMesh, zMesh, xMeshUnder, yMeshUnder, zMeshUnder, xConeMesh, xConeMeshUnder, yConeMesh, yConeMeshUnder, zConeMesh, zConeMeshUnder)

        positionLines = [group]
    }

    return positionLines
}

function getCirclePoints(pointCount: number, radius: number, sinMask: THREE.Vector3, cosMask: THREE.Vector3, startAngle: number = 0, scaleAngle: number = 1) {
    const points: THREE.Vector3[] = []
    
    for (let i = 0; i < pointCount + 1; i++) {
        const angle = startAngle + (Math.PI * 2 / pointCount * i) * scaleAngle

        const sinVal = Math.sin(angle) * radius
        const cosVal = Math.cos(angle) * radius

        const point = new THREE.Vector3(sinVal, sinVal, sinVal).multiply(sinMask).add(new THREE.Vector3(cosVal, cosVal, cosVal).multiply(cosMask))
        points.push(point)
    }

    return points
}

export function getRotationLines(): THREE.Object3D[] {
    if (!rotationLines) {
        //x
        const xPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)/*, rad(180 - 30), 60 / 360*/)
        const xGeometry = new LineGeometry().setFromPoints(xPoints)
        const xMesh = new Line2(xGeometry, new LineMaterial({color: RED, linewidth: 5}))
        const xMeshUnder = new Line2(xGeometry, new LineMaterial({color: RED, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //y
        const yPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)/*, rad(270 - 30), 60 / 360*/)
        const yGeometry = new LineGeometry().setFromPoints(yPoints)
        const yMesh = new Line2(yGeometry, new LineMaterial({color: GREEN, linewidth: 5}))
        const yMeshUnder = new Line2(yGeometry, new LineMaterial({color: GREEN, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //z
        const zPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)/*, rad(90 - 30), 60 / 360*/)
        const zGeometry = new LineGeometry().setFromPoints(zPoints)
        const zMesh = new Line2(zGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const zMeshUnder = new Line2(zGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        const group = new THREE.Group()
        group.add(xMesh, yMesh, zMesh, xMeshUnder, yMeshUnder, zMeshUnder)

        rotationLines = [group]
    }

    return rotationLines
}

export function getScaleLines(): THREE.Object3D[] {
    if (!scaleLines) {
        //x
        const xPoints = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-L_SIZE, 0, 0)]
        const xGeometry = new LineGeometry().setFromPoints(xPoints)
        const xMesh = new Line2(xGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const xMeshUnder = new Line2(xGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))
        
        //y
        const yPoints = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, L_SIZE, 0)]
        const yGeometry = new LineGeometry().setFromPoints(yPoints)
        const yMesh = new Line2(yGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const yMeshUnder = new Line2(yGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //z
        const zPoints = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -L_SIZE)]
        const zGeometry = new LineGeometry().setFromPoints(zPoints)
        const zMesh = new Line2(zGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const zMeshUnder = new Line2(zGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        scaleLines = [xMesh, yMesh, zMesh, xMeshUnder, yMeshUnder, zMeshUnder]
    }

    return scaleLines
}
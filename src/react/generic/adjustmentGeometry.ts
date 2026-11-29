import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

let positionLines: undefined | Line2[] = undefined
let rotationLines: undefined | Line2[] = undefined
let scaleLines: undefined | THREE.Object3D[] = undefined

const L_SIZE = 1
const L_OPAC = 0.5
const L_BLU_OPAC = 1
const L_CIRCPOINTS = 32

const RED = 0xd42327
const GREEN = 0x08a84b
const BLUE = 0x0f5ff3

export function getPositionLines(): Line2[] {
    if (!positionLines) {
        //x
        const xPoints = [new THREE.Vector3(-L_SIZE, 0, 0), new THREE.Vector3(L_SIZE, 0, 0)]
        const xGeometry = new LineGeometry().setFromPoints(xPoints)
        const xMesh = new Line2(xGeometry, new LineMaterial({color: RED, linewidth: 5}))
        const xMeshUnder = new Line2(xGeometry, new LineMaterial({color: RED, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))
        
        //y
        const yPoints = [new THREE.Vector3(0, -L_SIZE, 0), new THREE.Vector3(0, L_SIZE, 0)]
        const yGeometry = new LineGeometry().setFromPoints(yPoints)
        const yMesh = new Line2(yGeometry, new LineMaterial({color: GREEN, linewidth: 5}))
        const yMeshUnder = new Line2(yGeometry, new LineMaterial({color: GREEN, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //z
        const zPoints = [new THREE.Vector3(0, 0, -L_SIZE), new THREE.Vector3(0, 0, L_SIZE)]
        const zGeometry = new LineGeometry().setFromPoints(zPoints)
        const zMesh = new Line2(zGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const zMeshUnder = new Line2(zGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        positionLines = [xMesh, yMesh, zMesh, xMeshUnder, yMeshUnder, zMeshUnder]
    }

    return positionLines
}

function getCirclePoints(pointCount: number, radius: number, sinMask: THREE.Vector3, cosMask: THREE.Vector3) {
    const points: THREE.Vector3[] = []
    
    for (let i = 0; i < pointCount + 1; i++) {
        const sinVal = Math.sin(Math.PI * 2 / pointCount * i) * radius
        const cosVal = Math.cos(Math.PI * 2 / pointCount * i) * radius

        const point = new THREE.Vector3(sinVal, sinVal, sinVal).multiply(sinMask).add(new THREE.Vector3(cosVal, cosVal, cosVal).multiply(cosMask))
        points.push(point)
    }

    return points
}

export function getRotationLines(): Line2[] {
    if (!rotationLines) {
        //x
        const xPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1))
        const xGeometry = new LineGeometry().setFromPoints(xPoints)
        const xMesh = new Line2(xGeometry, new LineMaterial({color: RED, linewidth: 5}))
        const xMeshUnder = new Line2(xGeometry, new LineMaterial({color: RED, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //y
        const yPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))
        const yGeometry = new LineGeometry().setFromPoints(yPoints)
        const yMesh = new Line2(yGeometry, new LineMaterial({color: GREEN, linewidth: 5}))
        const yMeshUnder = new Line2(yGeometry, new LineMaterial({color: GREEN, opacity: L_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        //z
        const zPoints = getCirclePoints(L_CIRCPOINTS, L_SIZE, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0))
        const zGeometry = new LineGeometry().setFromPoints(zPoints)
        const zMesh = new Line2(zGeometry, new LineMaterial({color: BLUE, linewidth: 5}))
        const zMeshUnder = new Line2(zGeometry, new LineMaterial({color: BLUE, opacity: L_OPAC * L_BLU_OPAC, transparent: true, depthTest: false, linewidth: 5}))

        rotationLines = [xMesh, yMesh, zMesh, xMeshUnder, yMeshUnder, zMeshUnder]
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
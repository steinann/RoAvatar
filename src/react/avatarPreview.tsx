import * as THREE from 'three';
import { useCallback, useContext, useEffect, useState } from "react"
import { AuthContext } from "./context/auth-context"
import { OutfitContext, OutfitFuncContext } from "./context/outfit-context"
import { AvatarType, Instance, Outfit, Authentication, API, RBX, RBXRenderer, FLAGS, mountElement, LayeredClothingAssetOrder, base64ToArrayBuffer, AnimatorWrapper, HumanoidDescriptionWrapper, Vector3, getCameraCFrameForHeadshotCustomized, lerpCFrame, CFrame, FindFirstMatchingAttachment, AttachmentWrapper, getCameraCFrameForAvatarCustomized, BackgroundRenderer, OutfitModel, getCameraCFrameForHeadshotNonCustomized, getThumbnailCameraCFrame, OutfitRenderer, type Vec3 } from 'roavatar-renderer';
import { CameraData, getCameraData, setCameraData } from './generic/cameraData';
import { Tooltip } from 'react-tooltip';
import { CONFIG } from './generic/config';
import { getRotationLines, getPositionLines, getScaleLines } from './generic/adjustmentGeometry';
import { ROAVATAR_API } from './generic/roavatar-api';
import { getSetting } from './generic/settings';
import { rigFaceTarget } from './generic/lookAnimation';

let hasLoadedAvatar = false
let outfitRenderer: OutfitRenderer | undefined = undefined
let currentRigType = AvatarType.R15
let currentRig: Instance | undefined = undefined
let backgroundRenderer: BackgroundRenderer | undefined = undefined
let lastOutfitModel: OutfitModel | undefined = undefined

let lastFrameTime = Date.now() / 1000

let currentlyChangingRig = false
let latestAnimName = "idle"

const gravity = 196.2
const jumpPower = 50
let addedHeight = -0.1
let heightPower = 0
let jumpTime = 0

const faceCameraSeconds = 10
const faceCameraTransition = 0.1 * 3.5 / faceCameraSeconds
let lastClickTime = 0
let lastFaceCameraTime = 0
let faceCameraPos: Vec3 = [0,0,0]

function plateuFunc(x: number) {
    return 6*Math.pow(x,5) - 15*Math.pow(x,4) + 10*Math.pow(x,3)
}

function updateAnim(animName: string, currentRig: Instance, auth?: Authentication) {
    if (!CONFIG.USE_OUTFIT_RENDERER) {
        const humanoid = currentRig.FindFirstChildOfClass("Humanoid")
        if (humanoid) {
            const animator = humanoid.FindFirstChildOfClass("Animator")
            if (animator) {
                const animatorW = new AnimatorWrapper(animator)

                //main animation
                let successfullyPlayed = animatorW.playAnimation(animName)
                if (!successfullyPlayed && animName === "pose") successfullyPlayed = animatorW.playAnimation("idle:0")

                if (!successfullyPlayed && animName.startsWith("emote.") && auth) {
                    const emoteId = BigInt(animName.split(".")[1])
                    animatorW.loadAvatarAnimation(emoteId, true, true).then(() => {
                        animatorW.playAnimation(animName)
                    })
                } else if (!successfullyPlayed && animName.startsWith("id.") && auth) {
                    const animId = BigInt(animName.split(".")[1])
                    animatorW.loadAnimation(animId, true).then(() => {
                        animatorW.playAnimation(animName)
                    })
                }
            }
        }
    } else {
        if (outfitRenderer) {
            outfitRenderer.setMainAnimation(animName)
        }
    }
}

function setRigTo(animName: string, newRigType: AvatarType, auth: Authentication, setError: (a: string | undefined) => void, setCurrentRig: (a: Instance | undefined) => void) {
    addedHeight = -0.1
    heightPower = 0
    jumpTime = 0

    return new Promise<undefined>((resolve) => {
        if (!currentlyChangingRig) {
            currentlyChangingRig = true

            if (currentRig) {
                currentRig.Destroy()
                currentRig = undefined
                setCurrentRig(undefined)
            }
            currentRigType = newRigType

            const rigURL = `roavatar://Rig${currentRigType}.rbxm`

            API.Asset.GetRBX(rigURL, undefined).then(result => {
                if (result instanceof RBX) {
                    const newRig = result.generateTree().GetChildren()[0]

                    currentRig = newRig
                    setCurrentRig(newRig)
                    RBXRenderer.addInstance(currentRig, auth);
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (window as any).rig = currentRig

                    updateAnim(animName, currentRig, auth)

                    //console.log("new rig", currentRig)

                    setError(undefined)
                } else {
                    //TODO: display error
                    setError("Failed to change rig")
                }
                currentlyChangingRig = false
                resolve(undefined)
            })
        }
    })
}

let currentlyUpdatingPreview = false
let failedLastDescription = false
function updatePreview(currentAnim: string, outfitModel: OutfitModel, auth: Authentication, setError: (a: string | undefined) => void, setCurrentRig: (a: Instance | undefined) => void) {
    if (CONFIG.USE_OUTFIT_RENDERER) {
        if (!outfitRenderer) {
            outfitRenderer = new OutfitRenderer(auth, outfitModel)
            outfitRenderer.doCameraUpdate = false
            outfitRenderer.doCameraUpdateOnLoad = false
        }

        outfitRenderer.onSuccess.Connect(() => {
            currentRig = outfitRenderer?.currentRig;
            setCurrentRig(currentRig);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).rig = currentRig
            setError(undefined)
        })

        outfitRenderer.onError.Connect((errorType) => {
            switch (errorType) {
                case "rig":
                    setError("Failed to change rig")
                    break
                case "humanoidDescription":
                    setError("Failed to apply HumanoidDescription (caused by deleted items, bad internet, not logged in)")
                    break
            }
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).backgroundRenderer = outfitRenderer.backgroundRenderer;
        outfitRenderer.backgroundRenderer.affectSceneLighting = false
        backgroundRenderer = outfitRenderer.backgroundRenderer
        getSetting("s-postprocessing", false).then((enabled) => {
            if (outfitRenderer) outfitRenderer.backgroundRenderer.affectSceneLighting = enabled as boolean
        })

        outfitRenderer.setOutfitModel(outfitModel)
    } else {
        if (!currentlyUpdatingPreview) {
            currentlyUpdatingPreview = true

            if (!backgroundRenderer) {
                backgroundRenderer = new BackgroundRenderer(auth);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (window as any).backgroundRenderer = backgroundRenderer;
                backgroundRenderer.affectSceneLighting = false
                getSetting("s-postprocessing", false).then((enabled) => {
                    if (backgroundRenderer) backgroundRenderer.affectSceneLighting = enabled as boolean
                })
            }
            backgroundRenderer.setBackground(outfitModel.background?.id)

            if (FLAGS.LOAD_TEST_PLACE) {
                API.Asset.GetRBX(FLAGS.LOAD_TEST_PLACE).then((result) => {
                    if (result instanceof RBX) {
                        console.log("Loaded", FLAGS.LOAD_TEST_PLACE)
                        console.log(result)

                        const root = result.generateTree()
                        console.log(root)
                        currentRig = root
                        RBXRenderer.addInstance(root, auth)
                    }
                })

                //return
            }

            //update rig
            const newRigType: AvatarType = outfitModel.outfit.playerAvatarType

            const promises: Promise<undefined>[] = []
            if (newRigType !== currentRigType || !currentRig) {
                promises.push(setRigTo(currentAnim, newRigType, auth, setError, setCurrentRig))
            }

            Promise.all(promises).then(() => {
                //get humanoid description
                const hrp = new Instance("HumanoidDescription")
                const hrpWrapper = new HumanoidDescriptionWrapper(hrp)
                hrpWrapper.fromOutfit(outfitModel.outfit)
                
                if (currentRig) {
                    const humanoid = currentRig.FindFirstChildOfClass("Humanoid")
                    if (humanoid) {
                        //apply humanoid description to rig
                        if (failedLastDescription) { //force next humanoiddescription to do an apply all
                            const ogDesc = humanoid.FindFirstChildOfClass("HumanoidDescription")
                            if (ogDesc) {
                                ogDesc.Destroy()
                            }
                        }

                        hrpWrapper.applyDescription(humanoid).then((result) => {
                            if (currentRig) {
                                updateAnim(latestAnimName, currentRig, auth) //hack done so animation can switch between idle/pose based on availability
                                RBXRenderer.addInstance(currentRig, auth)
                            }
                            if (result instanceof Instance) {
                                failedLastDescription = false
                                currentlyUpdatingPreview = false
                                if (outfitModel !== lastOutfitModel && lastOutfitModel) {
                                    updatePreview(currentAnim, lastOutfitModel, auth, setError, setCurrentRig)
                                }
                                setError(undefined)
                            } else {
                                failedLastDescription = true
                                //TODO: show error!
                                setError("Failed to apply HumanoidDescription (caused by deleted items, bad internet, not logged in)")
                                currentlyUpdatingPreview = false
                            }
                        })
                    } else {
                        currentlyUpdatingPreview = false
                    }
                } else {
                    currentlyUpdatingPreview = false
                }
            })
        }
    }
}

function findAccessoryInRig(rig: Instance, id: bigint) {
    const humanoid = rig.FindFirstChildOfClass("Humanoid")
    if (!humanoid) return
    const humanoidDescription = humanoid.FindFirstChildOfClass("HumanoidDescription")
    if (!humanoidDescription) return
    const hdw = new HumanoidDescriptionWrapper(humanoidDescription)
    const accessoryDescription = hdw.getAccessoryDescriptionWithId(id)
    if (!accessoryDescription) return
    const accessoryInstance = accessoryDescription.Prop("Instance") as Instance | undefined
    return accessoryInstance
}

function renderLines(lines: THREE.Object3D[], shouldShow: boolean, linesCF?: CFrame, linesSize?: number) {
    for (const line of lines) {
        if (shouldShow && linesCF) { //add to scene
            if (!line.parent) RBXRenderer.scene.add(line)
            //update cf
            const pos = new THREE.Vector3()
            const quat = new THREE.Quaternion()
            const scale = new THREE.Vector3()

            const lineMatrix = linesCF.getTHREEMatrix()
            lineMatrix.decompose(pos, quat, scale)

            line.position.set(...pos.toArray())
            line.quaternion.set(...quat.toArray())
            if (linesSize) line.scale.set(linesSize, linesSize, linesSize)
        } else { //remove from scene
            if (line.parent) RBXRenderer.scene.remove(line)
        }
    }
}

function renderExtraDetails(cameraData: CameraData) {
    let linesCF = undefined
    let linesSize = 1

    //adjustment details
    if (currentRig && cameraData.adjustmentId > 0n && cameraData.adjustmentOpen) {
        const accessory = findAccessoryInRig(currentRig, cameraData.adjustmentId)
        const handle = accessory?.FindFirstChild("Handle")
        if (handle && handle.className.includes("Part")) {
            //use handle position
            const handleCF = handle.Prop("CFrame") as CFrame
            linesCF = handleCF.clone()
            linesCF.Orientation = [0,0,0]
            
            const handleSize = handle.Prop("Size") as Vector3
            linesSize = Math.max(1, (handleSize.X + handleSize.Y + handleSize.Z) / 3)

            //use attachment original orientation
            let attachmentToUse = undefined

            for (const attachment of handle.GetChildren()) {
                if (attachment.className === "Attachment") {
                    const matchingAttachment = FindFirstMatchingAttachment(attachment.Prop("Name") as string, currentRig)
                    if (matchingAttachment) {
                        attachmentToUse = matchingAttachment
                        break
                    }
                }
            }

            if (attachmentToUse) {
                const attachmentToUseW = new AttachmentWrapper(attachmentToUse)
                linesCF.Orientation = attachmentToUseW.getWorldCFrame().Orientation
            }
        }
    }

    const positionLines = getPositionLines()
    const rotationLines = getRotationLines()
    const scaleLines = getScaleLines()

    renderLines(positionLines, cameraData.adjustmentType === "position", linesCF, linesSize)
    renderLines(rotationLines, cameraData.adjustmentType === "rotation", linesCF, linesSize)
    renderLines(scaleLines, cameraData.adjustmentType === "scale", linesCF, linesSize)
}

function jump() {
    if (addedHeight < 0) {
        addedHeight = 0
        heightPower = jumpPower
        jumpTime = 0

        if (currentRig) {
            updateAnim("jump", currentRig, undefined)
        }
    }
}

function tickJump(delta: number) {
    let heightAddedThisTick = 0
    if (addedHeight >= 0) {
        heightAddedThisTick = heightPower * delta
        heightPower -= gravity * delta
        jumpTime += delta

        addedHeight += heightAddedThisTick
        
        if (addedHeight < 0) {
            heightAddedThisTick += -addedHeight
        }

        if (currentRig) {
            if (addedHeight < 0) {
                updateAnim("idle", currentRig, undefined)
            } else {
                if (heightAddedThisTick > 0 && jumpTime <= 0.31) {
                    updateAnim("jump", currentRig, undefined)
                } else {
                    updateAnim("fall", currentRig, undefined)
                }
            }
        }
    }
    if (currentRig && heightAddedThisTick !== 0) {
        const hrp = currentRig.FindFirstChild("HumanoidRootPart")
        if (hrp) {
            const ogCF = (hrp.Prop("CFrame") as CFrame).clone()
            ogCF.Position[1] += heightAddedThisTick
            hrp.setProperty("CFrame", ogCF)
        }
    }
}

let animationInterval: number | undefined = undefined

let mousePos: [number, number] = [0,0]

function updateMousePos(e: MouseEvent) {
    mousePos = [e.clientX, e.clientY]
}

export default function AvatarPreview({ children, setSaveAlwaysOn, setOutfit, animName, setCurrentRig }: React.PropsWithChildren & { setSaveAlwaysOn: (a: boolean) => void, setOutfit: (a: Outfit) => void, animName: string, setCurrentRig: (a: Instance | undefined) => void }): React.JSX.Element {
    const auth = useContext(AuthContext)
    const outfit = useContext(OutfitContext)
    const outfitFunc = useContext(OutfitFuncContext)

    const animLock = outfitFunc.animLock
    const containerRef = useCallback(mountElement, [])

    const [cameraLocked, setCameraLocked] = useState(true)
    const [error, _setError] = useState<string | undefined>(undefined)
    const [warning, _setWarning] = useState<string | undefined>(undefined)
    const [canFocus, setCanFocus] = useState<boolean>(true)
    const [isPfp, setIsPfp] = useState<boolean>(false)

    latestAnimName = animName

    function setError(error: string | undefined) {
        if (error) {
            console.error(`Preview Error: ${error}`)
        }
        _setError(error)
    }

    function setWarning(warning: string | undefined) {
        if (warning) {
            console.warn(`Preview Warning: ${warning}`)
        }
        _setWarning(warning)
    }

    //set warning based on outfit
    useEffect(() => {
        let layeredCount = 0

        const ignoredTypes = ["HairAccessory", "EyebrowAccessory", "EyelashAccessory"]

        for (const asset of outfit.assets) {
            if (LayeredClothingAssetOrder[asset.assetType.id] !== undefined && !ignoredTypes.includes(asset.assetType.name)) {
                layeredCount += 1
            }
        }

        if (layeredCount >= 2 && outfit.playerAvatarType === AvatarType.R15) {
            setWarning(undefined)
        } else {
            setWarning(undefined)
        }
    }, [outfit])

    //jump with space & look at camera
    useEffect(() => {
        const keyDownListener = (e: KeyboardEvent) => {
            if ((e.target as HTMLElement)?.tagName == "INPUT") {
                return
            }

            if (e.key === " ") {
                const cameraData = getCameraData()
                if (cameraData.type === "Editor") {
                    jump()
                }
            }
        }

        const clickListener = (e: MouseEvent) => {
            if ((e.target as HTMLElement)?.tagName == "INPUT") {
                return
            }

            if ((e.target as HTMLElement).id !== "OutfitInfo-outfit-image-3d") return

            const currentTime = Date.now() / 1000

            const transitionTime = currentTime - lastFaceCameraTime

            if (currentTime - lastClickTime < 0.3) {
                if (transitionTime > faceCameraSeconds) { //transition over
                    lastFaceCameraTime = currentTime
                    faceCameraPos = RBXRenderer.firstScene.camera.position.toArray() as Vec3
                } else if (transitionTime < faceCameraSeconds - faceCameraTransition * faceCameraSeconds && transitionTime > faceCameraTransition * faceCameraSeconds) {
                    lastFaceCameraTime = currentTime - faceCameraSeconds + faceCameraTransition * faceCameraSeconds
                }
            }

            lastClickTime = currentTime
        }

        document.addEventListener("keydown", keyDownListener)
        document.addEventListener("click", clickListener)
        
        return () => {
            document.removeEventListener("keydown", keyDownListener)
            document.removeEventListener("click", clickListener)
        }
    })

    //load the initial avatar
    useEffect(() => {
        if (auth) {
            if (!hasLoadedAvatar) {
                const urlParams = new URLSearchParams(window.location.search)
                const base64Json = urlParams.get("base64")
                const buffer = urlParams.get("buffer")
                const apiId = urlParams.get("api")
                const userId = urlParams.get("userId")

                if (buffer) {
                    console.log("buffer", buffer)
                    const arrayBuffer = base64ToArrayBuffer(buffer.replace(/\s/g, ''))
                    const outfit = new Outfit()
                    outfit.fromBuffer(arrayBuffer, auth).then(() => {
                        setOutfit(outfit)
                        hasLoadedAvatar = true
                    })
                }

                if (apiId && !buffer) {
                    ROAVATAR_API.avatars.getAvatar(apiId).then((outfit) => {
                        if (outfit instanceof Outfit) {
                            outfit.creatorId = outfit.creatorId || Number(userId)
                            setOutfit(outfit)
                            hasLoadedAvatar = true
                        }
                    })
                }

                if (base64Json && !buffer && !apiId) {
                    const jsonData = atob(base64Json)
                    const outfit = new Outfit()
                    outfit.fromJson(JSON.parse(jsonData))
                    setOutfit(outfit)
                    hasLoadedAvatar = true
                }

                if (!base64Json && !buffer && !apiId) {
                    API.Avatar.GetAvatarModel().then(result => {
                        if (!(result instanceof Response)) {
                            outfitFunc.setOutfitModel(result)
                            hasLoadedAvatar = true
                        }
                    })
                } else {
                    setSaveAlwaysOn(true)
                }
            } else {
                lastOutfitModel = outfitFunc.outfitModel
                updatePreview(animName, outfitFunc.outfitModel, auth, setError, setCurrentRig)
            }
        }
    }, [auth, outfit, setOutfit, outfitFunc, setSaveAlwaysOn, animName, setCurrentRig])

    //play/load animations
    useEffect(() => {
        if (currentRig) {
            updateAnim(animName, currentRig, auth)
        }
    }, [auth, animName, outfit])

    //render animations
    useEffect(() => {
        if (animationInterval) {
            clearInterval(animationInterval)
        }

        animationInterval = window.setInterval(() => {
            const currentTime = Date.now() / 1000

            //update camera position
            const cameraData = getCameraData()
            const newCameraData = cameraData.clone()
            if (cameraLocked && currentRig) {
                const upperTorso = currentRig.FindFirstChild("HumanoidRootPart")
                if (upperTorso) {
                    const controls = RBXRenderer.getRendererControls()
                    const camera = RBXRenderer.getRendererCamera()

                    const pos = upperTorso.Prop("Position") as Vector3

                    if (controls) {
                        const offset = new THREE.Vector3().subVectors(camera.position, controls.target)

                        controls.target.set(pos.X, pos.Y + 0.5, pos.Z)
                        camera.position.set(pos.X + offset.x, pos.Y + 0.5 + offset.y, pos.Z + offset.z)
                        controls.update()
                    }
                }
            }

            //update outfitRenderer background
            if (outfitRenderer) {
                outfitRenderer.backgroundRenderer.cameraAffectsRotation = cameraData.rotateBackground
                outfitRenderer.backgroundRenderer.cameraAffectsTransparency = !cameraData.rotateBackground
            }

            //update animation and instance renderables
            if (CONFIG.USE_OUTFIT_RENDERER) {
                if (outfitRenderer) {
                    const deltaTime = Date.now() / 1000 - lastFrameTime
                    lastFrameTime = Date.now() / 1000
                    tickJump(deltaTime)

                    if (!animLock.locked) {
                        outfitRenderer.animateOnce(deltaTime)
                    } else {
                        outfitRenderer.animateOnce(deltaTime * animLock.deltaTimeMult,
                            animLock.lockType === "time" ? animLock.value : undefined, 
                            animLock.lockType === "keyframe" ? animLock.value : undefined
                        )
                    }
                }
            } else {
                if (currentRig && auth) {
                    const humanoid = currentRig.FindFirstChildOfClass("Humanoid")
                    if (humanoid) {
                        const animator = humanoid.FindFirstChildOfClass("Animator")
                        if (animator) {
                            const deltaTime = Date.now() / 1000 - lastFrameTime
                            lastFrameTime = Date.now() / 1000

                            tickJump(deltaTime)

                            const animatorW = new AnimatorWrapper(animator)

                            //const currentTrack = animatorW.getCurrentAnimationTrack()

                            if (!animLock.locked) {
                                animatorW.renderAnimation(deltaTime)
                            } else {
                                animatorW.renderAnimation(deltaTime * animLock.deltaTimeMult,
                                    animLock.lockType === "time" ? animLock.value : undefined, 
                                    animLock.lockType === "keyframe" ? animLock.value : undefined
                                )
                                //const time = animLock.lockType === "time" ? animLock.value : currentTrack.getKeyframeTime(animLock.value)
                                //currentTrack.setTime(time)
                            }
                        }
                    } else if (FLAGS.LOAD_TEST_PLACE) {
                        currentRig.preRender()
                            
                        RBXRenderer.addInstance(currentRig, auth)
                    }
                }
            }

            const normTransitionTime = cameraData.getNormalizedPassedTransitionTime()
            const isTransition = cameraData.isTransition()

            if (currentRig) {
                //update camera
                let targetCF = new CFrame()

                const controls = RBXRenderer.getRendererControls()
                if (controls) {
                    controls.maxDistance = ["Editor", "GPose"].includes(cameraData.type) && !cameraData.isTransition() ? 25 : 8 //so camera isnt super far away when transitioning to editor
                    controls.update(0)
                    targetCF = RBXRenderer.getCameraCFrame()

                    controls.enabled = ["Editor", "GPose"].includes(cameraData.type) && !isTransition
                }

                if (cameraData.type === "AvatarHeadshot") {
                    targetCF = getCameraCFrameForHeadshotCustomized(currentRig, cameraData.thumbnailFov, cameraData.yRot, cameraData.distanceScale) || targetCF
                } else if (cameraData.type === "Avatar") {
                    targetCF = getCameraCFrameForAvatarCustomized(currentRig, cameraData.thumbnailFov, cameraData.yRot) || targetCF
                } else if (cameraData.type === "AvatarHeadshotLegacy") {
                    const result = getCameraCFrameForHeadshotNonCustomized(currentRig)
                    targetCF = result.cframe
                    newCameraData.legacyFov = result.fov
                } else if (cameraData.type === "AvatarLegacy") {
                    targetCF = getThumbnailCameraCFrame(currentRig, 70) || targetCF
                    newCameraData.legacyFov = 70
                }

                const targetFOV = newCameraData.fov

                if (isTransition) {
                    const newCF = lerpCFrame(cameraData.previousCF, targetCF, normTransitionTime)
                    RBXRenderer.setCameraCFrame(newCF)
                } else if (cameraData.type !== "Editor") {
                    RBXRenderer.setCameraCFrame(targetCF)
                }

                RBXRenderer.setCameraFov(targetFOV)

                setCameraData(newCameraData)

                if (canFocus !== cameraData.canFocus) {
                    setCanFocus(cameraData.canFocus)
                }

                const newIsPfp = cameraData.type === "AvatarHeadshot" || cameraData.type === "AvatarHeadshotLegacy"
                if (isPfp !== newIsPfp) {
                    setIsPfp(newIsPfp)
                }
            }

            //render background
            if (backgroundRenderer) {
                backgroundRenderer.cameraAffectsRotation = cameraData.rotateBackground
                backgroundRenderer.cameraAffectsTransparency = !cameraData.rotateBackground
                backgroundRenderer.animateOnce()
            }

            //add extra details
            renderExtraDetails(getCameraData())

            //render instances
            if (currentRig && auth) {
                const faceTime = currentTime - lastFaceCameraTime
                if (faceTime < faceCameraSeconds) {
                    const normTime = faceTime / faceCameraSeconds
                    //const sinVal = Math.sin(faceTime / faceCameraSeconds * Math.PI)
                    let faceCameraWeight = 1 - Math.abs(Math.pow(2*normTime - 1, 3)) //Math.min((1 - Math.pow(1 - sinVal, 4))*1.25,1)

                    if (normTime <= faceCameraTransition) {
                        faceCameraWeight = plateuFunc(normTime / faceCameraTransition)
                    } else if (normTime >= 1 - faceCameraTransition) {
                        faceCameraWeight = 1 - plateuFunc((normTime - (1 - faceCameraTransition)) / faceCameraTransition)
                    } else {
                        faceCameraWeight = 1
                    }

                    if (cameraData.type === "Editor" && isTransition) {
                        faceCameraWeight *= normTransitionTime
                    } else if (cameraData.type !== "Editor") {
                        if (isTransition) {
                            faceCameraWeight *= (1 - normTransitionTime)
                        } else {
                            faceCameraWeight *= 0
                        }
                    }

                    if (rigFaceTarget(currentRig, faceCameraPos, faceCameraWeight) <= 0) lastFaceCameraTime = 0
                }

                rigFaceTarget(currentRig, cameraData.gposeFacePos, cameraData.faceWeight)

                currentRig.preRender()
                            
                RBXRenderer.addInstance(currentRig, auth)
            }

            //update renderer size and interaction
            const container = document.getElementById("avatar-preview")
            if (container) {
                if (!CONFIG.MULTI_VIEWPORT) {
                    if (RBXRenderer.resolution[0] !== container.clientWidth || RBXRenderer.resolution[1] !== container.clientHeight) {
                        RBXRenderer.setRendererSize(container.clientWidth, container.clientHeight)
                    }
                } else {
                    if (RBXRenderer.resolution[0] !== document.body.clientWidth || RBXRenderer.resolution[1] !== document.body.clientHeight) {
                        RBXRenderer.setRendererSize(document.body.clientWidth, document.body.clientHeight)
                    }

                    const bounds = container.getBoundingClientRect()
                    RBXRenderer.firstScene.viewport = [bounds.left, document.body.clientHeight - bounds.bottom, container.clientWidth, container.clientHeight]
                    RBXRenderer.firstScene.scissor = RBXRenderer.firstScene.viewport

                    if (mousePos[0] > bounds.left && mousePos[0] < bounds.right && mousePos[1] > bounds.top && mousePos[1] < bounds.bottom) {
                        container.style.pointerEvents = "unset"
                    } else {
                        container.style.pointerEvents = "none"
                    }
                }
            }
        }, 1000 / 60)

        return () => {
            if (animationInterval) {
                clearInterval(animationInterval)
                animationInterval = undefined
            }
        }
    }, [auth, cameraLocked, animLock, canFocus, setCanFocus, isPfp, setIsPfp])

    useEffect(() => {
        document.body.addEventListener("mousemove", updateMousePos)

        return () => {
            document.body.removeEventListener("mousemove", updateMousePos)
        }
    })

    let previewInfoClass = "none"
    let previewInfoMessage = ""
    if (warning) {
        previewInfoClass = "warning"
        previewInfoMessage = warning
    }
    if (error) {
        previewInfoClass = "error"
        previewInfoMessage = error
    }

    return (<div id="avatar-preview" className={`avatar-preview${isPfp ? " pfp-frame" : ""}`} ref={containerRef} onMouseDown={(e) => {
        if (e.buttons == 2 && (e.target as HTMLCanvasElement).id === "OutfitInfo-outfit-image-3d") {
            setCameraLocked(false)
        }
    }}>
        {/*Recenter camera button*/}
        {canFocus ? <button
        className={`avatar-preview-focus icon-button${cameraLocked ? " focus-disabled" : ""}`}
        data-tooltip-id="avatarpreview-recenter"
        data-tooltip-content="Recenter Camera"
        data-tooltip-place='bottom'
        onContextMenu={(e) => {e.preventDefault()}} onClick={(e) => {
            e.preventDefault()
            setCameraLocked(true)
        }}>
            <span className="material-symbols-outlined">center_focus_weak</span>
        </button> : null}
        {canFocus && !cameraLocked ? <Tooltip id="avatarpreview-recenter"/> : null}
        {/*Error/warning text*/}
        <div className={`preview-info ${previewInfoClass}`}>
            <div className="preview-info-icon">
                <span title="Warning" className='material-symbols-outlined warning'>warning</span>
                <span title="Error" className='material-symbols-outlined error'>block</span>
            </div>
            <div className='preview-info-message roboto-600'>
                {previewInfoMessage}
            </div>
        </div>
        {children}
    </div>)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).jump = jump
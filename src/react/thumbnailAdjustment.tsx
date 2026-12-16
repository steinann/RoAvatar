import { useCallback, useContext, useEffect, useRef, useState } from "react"
import { API, AvatarType, ItemInfo, mapNum, RBXRenderer, specialClamp, type ThumbnailCustomizations_Result } from "roavatar-renderer"
import { AnimLock, OutfitContext, OutfitFuncContext } from "./context/outfit-context"
import SliderInput from "./generic/sliderInput"
import { getCameraData, setCameraData, type CameraDataType } from "./generic/cameraData"
import Icon from "./generic/icon"
import ItemCategory from "./itemCategory"
import RadialButton from "./generic/radialButton"
import { AuthContext } from "./context/auth-context"
import { AlertContext } from "./context/alert-context"
import SelectInput from "./generic/selectInput"
import { Tooltip } from "react-tooltip"
import ItemCard from "./itemCard"

const ThumbnailCustomizationType = {
    "AvatarHeadshot": 1,
    "Avatar": 2,
}

class ThumbnailCustomization {
    thumbnailType: number
    emoteAssetId: number = 0
    fieldOfViewDeg: number = 28.751935958862305
    yRotDeg: number = 0
    distanceScale: number = 1

    constructor(thumbnailType: number) {
        this.thumbnailType = thumbnailType
    }

    clone(): ThumbnailCustomization {
        const copy = new ThumbnailCustomization(this.thumbnailType)
        copy.emoteAssetId = this.emoteAssetId
        copy.fieldOfViewDeg = this.fieldOfViewDeg
        copy.yRotDeg = this.yRotDeg
        copy.distanceScale = this.distanceScale

        return copy
    }
}

type ThumbnailCustomizationProperty = "thumbnailType" | "emoteAssetId" | "fieldOfViewDeg" | "yRotDeg" | "distanceScale"

function getCameraTypeName(selectedType: SelectedType, selectedCameraType: SelectedCameraType): CameraDataType {
    if (selectedType === "Fullbody") {
        return selectedCameraType === "Custom" ? "Avatar" : "AvatarLegacy"
    } else {
        return selectedCameraType === "Custom" ? "AvatarHeadshot" : "AvatarHeadshotLegacy"
    }
}

function CustomizationSlider({name, min, max, normal, property, thumbnailCustomization, setThumbnailCustomization, selectedType, selectedCameraType}: {
    name: string,
    min: number,
    max: number,
    normal: number,
    property: ThumbnailCustomizationProperty,
    thumbnailCustomization: ThumbnailCustomization,
    setThumbnailCustomization: (a: ThumbnailCustomization) => void,
    selectedType: SelectedType,
    selectedCameraType: SelectedCameraType,
}): React.JSX.Element {
    const setValue = useCallback((val: number) => {
        const newCustom = thumbnailCustomization.clone()
        newCustom[property] = Math.round(val * 100) / 100

        setThumbnailCustomization(newCustom)
    }, [property, setThumbnailCustomization, thumbnailCustomization])

    const [proposedValue, setProposedValue] = useState<string | undefined>(undefined)

    const inputRef = useRef<HTMLInputElement>(null)

    const isInactive = (selectedType === "Fullbody" && property === "distanceScale") || selectedCameraType === "Legacy"

    const value = thumbnailCustomization[property]
    let valueToShowNum = Math.round(value * 100) / 100
    if (property === "distanceScale") valueToShowNum = Math.abs(valueToShowNum)

    const valueToShow = proposedValue !== undefined ? proposedValue : valueToShowNum

    const updateValue = useCallback((val: number) => {
        if (isInactive) return

        val = mapNum(val, 0, 1, min, max)
        setValue(val)
    }, [isInactive, max, min, setValue])

    return <div className="thumbnail-customization-slider" style={{opacity: isInactive ? 0.3 : 1}}>
        <div className="thumbnail-customization-top">
            <span className="thumbnail-customization-slider-name roboto-600">{name}</span>
            <button className="clear" onClick={()=>{setValue(normal)}}>
                <Icon>delete</Icon>
            </button>
        </div>
        <div className="thumbnail-customization-bottom">
            <SliderInput value={
                selectedType === "Fullbody" && property === "distanceScale" ?
                mapNum(1, min, max, 0, 1) :
                mapNum((selectedCameraType === "Legacy" && property === "distanceScale" ? -1 : 1) * thumbnailCustomization[property], min, max, 0, 1)
            } setValue={updateValue}/>
            <input ref={inputRef} className="thumbnail-customization-value roboto-600"
                value={valueToShow}
                onChange={(e) => {
                    const input = inputRef.current
                    if (input) {
                        //get value as only numbers
                        let strNum = e.target.value.match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/)?.toString()
                        if (e.target.value === "") strNum = ""
                        if (e.target.value === "-") strNum = "-"

                        if (strNum !== undefined && strNum.length <= 100) {
                            if (strNum === "" || strNum === "-") {
                                setProposedValue(strNum)
                                return
                            }

                            const proposedValue = strNum

                            const proposedValueNum = proposedValue.length > 0 ? Number(proposedValue) : 0
                            let sliderProposedValueNum = proposedValueNum 

                            sliderProposedValueNum = mapNum(sliderProposedValueNum, min, max, 0, 1)

                            if ((String(proposedValueNum) === proposedValue || String(proposedValueNum) + "0" === proposedValue) && 0 <= sliderProposedValueNum && sliderProposedValueNum <= 1) { //if valid
                                //update outfit
                                updateValue(sliderProposedValueNum)

                                setProposedValue(undefined)
                            } else { //not valid
                                //update proposal
                                setProposedValue(proposedValue)
                            }
                        }
                    }
                }}
            />
        </div>
    </div>
}

const lockDataMap = new Map<number,AnimLock>()

function AdjustmentBottom({thumbnailCustomization, selectedType, setSelectedType}: {thumbnailCustomization: ThumbnailCustomization, selectedType: SelectedType, setSelectedType: (a: SelectedType) => void}): React.JSX.Element {
    const auth = useContext(AuthContext)
    const alert = useContext(AlertContext)

    return <div className="thumbnail-adjustment-bottom">
        {/*<button style={{display: "none"}} className="thumbnail-advanced roboto-500" onClick={() => {setIsAdvanced(!isExit)}}>
            {isExit ? "Simple" : "Advanced"}
        </button>*/}
        <Tooltip id="thumbnail-type"/>
        <SelectInput 
            data-tooltip-place='right' data-tooltip-id="thumbnail-type" data-tooltip-content="Thumbnail to update"
            value={selectedType} setValue={setSelectedType as (a: string) => void} alternatives={["Head", "Fullbody"]} isUp={true}
        />
        <div className="dialog-actions">
            {/*<RadialButton className="dialog-cancel roboto-600" onClick={() => {
                if (!auth && alert) {
                    alert("Not authenticated", 3000, false)
                }
                if (!auth) return

                const promises: Promise<Response>[] = []

                //head
                if (selectedType === "Both" || selectedType === "Head") {
                    promises.push(new Promise((resolve) => {
                        API.Avatar.ResetThumbnailCustomization(auth, ThumbnailCustomizationType.AvatarHeadshot).then((response) => {
                            resolve(response)
                        })
                    }))
                }

                //fullbody
                if (selectedType === "Both" || selectedType === "Fullbody") {
                    promises.push(new Promise((resolve) => {
                        API.Avatar.ResetThumbnailCustomization(auth, ThumbnailCustomizationType.Avatar).then((response) => {
                            resolve(response)
                        })
                    }))
                }

                Promise.all(promises).then((results) => {
                    let failed = false

                    for (const result of results) {
                        if (result.status !== 200) {
                            failed = true
                            break
                        }
                    }

                    if (alert) {
                        if (failed) {
                            alert("Failed to remove thumbnail customization for " + selectedType, 3000, false, false)
                        } else {
                            alert("Successfully removed thumbnail customization for " + selectedType, 3000, false, true)
                        }
                    }

                    API.Avatar.RedrawThumbnail(auth)
                })
            }}>
                Remove
            </RadialButton>*/}
            <RadialButton className="dialog-confirm roboto-600" onClick={() => {
                if (!auth && alert) {
                    alert("Not authenticated", 3000, false)
                }
                if (!auth) return

                const promises: Promise<Response>[] = []

                const selectedCameraType: SelectedCameraType = thumbnailCustomization.distanceScale < 0 ? "Legacy" : "Custom"

                const camera = {
                    distanceScale: selectedCameraType === "Custom" ? thumbnailCustomization.distanceScale : -1,
                    fieldOfViewDeg: thumbnailCustomization.fieldOfViewDeg,
                    yRotDeg: thumbnailCustomization.yRotDeg
                }

                const cameraFullbody = {
                    distanceScale: selectedCameraType === "Custom" ? 1 : -1,
                    fieldOfViewDeg: thumbnailCustomization.fieldOfViewDeg,
                    yRotDeg: thumbnailCustomization.yRotDeg
                }

                //head
                if (selectedType === "Both" || selectedType === "Head") {
                    promises.push(new Promise((resolve) => {
                        API.Avatar.SetThumbnailCustomization(auth, {
                            camera,
                            emoteAssetId: thumbnailCustomization.emoteAssetId,
                            thumbnailType: ThumbnailCustomizationType.AvatarHeadshot
                        }).then((response) => {
                            resolve(response)
                        })
                    }))
                }

                //fullbody
                if (selectedType === "Both" || selectedType === "Fullbody") {
                    promises.push(new Promise((resolve) => {
                        API.Avatar.SetThumbnailCustomization(auth, {
                            camera: cameraFullbody,
                            emoteAssetId: thumbnailCustomization.emoteAssetId,
                            thumbnailType: ThumbnailCustomizationType.Avatar
                        }).then((response) => {
                            resolve(response)
                        })
                    }))
                }

                Promise.all(promises).then((results) => {
                    let failed = false

                    for (const result of results) {
                        if (result.status !== 200) {
                            failed = true
                            break
                        }
                    }

                    if (alert) {
                        if (failed) {
                            alert("Failed to save thumbnail customization for " + selectedType, 3000, false, false)
                        } else {
                            alert("Successfully updated thumbnail customization for " + selectedType, 3000, false, true)
                        }
                    }

                    API.Avatar.RedrawThumbnail(auth)
                })
            }}>
                Save
            </RadialButton>
        </div>
    </div>
}

function EmoteAdjustment({thumbnailCustomization, setThumbnailCustomization, selectedType, setSelectedType}: {thumbnailCustomization: ThumbnailCustomization, setThumbnailCustomization: (a: ThumbnailCustomization) => void, selectedType: SelectedType, setSelectedType: (a: SelectedType) => void}): React.JSX.Element {
    const outfitFunc = useContext(OutfitFuncContext)
    const auth = useContext(AuthContext)

    const [emoteDialogOpen, setEmoteDialogOpen] = useState(false)
    const emoteDialogRef = useRef<HTMLDialogElement>(null)
    const emoteInputRef = useRef<HTMLInputElement>(null)

    const selectedCameraType: SelectedCameraType = thumbnailCustomization.distanceScale < 0 ? "Legacy" : "Custom"

    const previewEmote = (value: string) => {
        const idValue = value || ""
        const ids = idValue.match(/^\d+|\d+\b|\d+(?=\w)/g)
        let id = null
        if (ids) {
            id = Number(ids[0])
        }

        if (id && !isNaN(id) && id > 0 && auth) {
            if (emoteInputRef.current) emoteInputRef.current.value = ""

            const newThumbnailCustomization = thumbnailCustomization.clone()
            if (newThumbnailCustomization.emoteAssetId !== id) {
                newThumbnailCustomization.emoteAssetId = Number(id)
            } else {
                newThumbnailCustomization.emoteAssetId = 0
            }
            setThumbnailCustomization(newThumbnailCustomization)
        }
    }

    return <>
        <ItemCategory
            searchData={{taxonomy:"", salesTypeFilter: 0}}
            categoryType={"Animations"}
            subCategoryType={"_Emotes"}
            setOutfit={outfitFunc.setOutfit}
            animName={outfitFunc.animName}
            setAnimName={outfitFunc.setAnimName}
            wornItems={[thumbnailCustomization.emoteAssetId]}
            onClickItem={(_auth, itemInfo) => {
                const newThumbnailCustomization = thumbnailCustomization.clone()
                if (newThumbnailCustomization.emoteAssetId !== itemInfo.id) {
                    newThumbnailCustomization.emoteAssetId = Number(itemInfo.id)
                } else {
                    newThumbnailCustomization.emoteAssetId = 0
                }
                setThumbnailCustomization(newThumbnailCustomization)
            }}
            showNames={false}
            style={{opacity: selectedCameraType === "Legacy" && selectedType === "Head" ? 0.25 : 1}}
        >
            <dialog style={emoteDialogOpen ? {opacity: 1} : {display: "none", opacity: 0}} ref={emoteDialogRef} onCancel={() => {setEmoteDialogOpen(false)}}>
                <span className="dialog-title roboto-700">Emote from URL or ID</span>
                <div className="dialog-line"></div>
                <span className="dialog-text dialog-text-margin roboto-400">Paste in the URL or ID for an emote to preview</span>
                <input ref={emoteInputRef} className="dialog-text-input roboto-400" placeholder="Item URL"></input>
                <div className="dialog-line"></div>
                <div className="dialog-actions">
                    <RadialButton className="dialog-cancel roboto-600" onClick={() => {
                        setEmoteDialogOpen(false)
                    }}>Cancel</RadialButton>
                    <RadialButton className="dialog-confirm roboto-600" onClick={() => {
                        setEmoteDialogOpen(false)
                        previewEmote(emoteInputRef.current?.value || "")
                    }}>Preview</RadialButton>
                </div>
                </dialog>
            <ItemCard
            auth={auth}
            forceImage="../assets/newnewoutfit.png"
            imageAffectedByTheme={true}
            includeName={false}
            itemInfo={new ItemInfo("None", "", -1, "")}
            buttonClassName="item-template-button"
            onDragOver={(e) => {
                e.preventDefault()
            }}
            onDrop={(e) => {
                const rawUriList = e.dataTransfer.getData("text/uri-list")
                const plainText = e.dataTransfer.getData("text/plain")

                const uriListEntry = rawUriList.split("\n").map((line) => {return line.trim()}).find((line) => {return !line.startsWith("#")})

                const url = uriListEntry || plainText.trim()

                if (url) {
                    previewEmote(url)
                }
            }} 
            onClick={() => {
                setEmoteDialogOpen(true)
            }}/>
        </ItemCategory>
        <div className="adjust-line" style={{margin: 0, marginTop: "2px"}}></div>
        <AdjustmentBottom thumbnailCustomization={thumbnailCustomization} selectedType={selectedType} setSelectedType={setSelectedType}/>
    </>
}

type SelectedType = "Both" | "Head" | "Fullbody"
type SelectedCameraType = "Custom" | "Legacy"

function CameraAdjustment({thumbnailCustomization, setThumbnailCustomization, selectedType, setSelectedType, selectedCameraType}: {thumbnailCustomization: ThumbnailCustomization, setThumbnailCustomization: (a: ThumbnailCustomization) => void, selectedType: SelectedType, setSelectedType: (a: SelectedType) => void, selectedCameraType: SelectedCameraType}): React.JSX.Element {
    //const outfitFunc = useContext(OutfitFuncContext)

    return <>
        <CustomizationSlider name="Rotation" min={-60} max={60} normal={0} property="yRotDeg" thumbnailCustomization={thumbnailCustomization} setThumbnailCustomization={setThumbnailCustomization} selectedType={selectedType} selectedCameraType={selectedCameraType}/>
        <CustomizationSlider name="Distance" min={0.5} max={2.5} normal={1} property="distanceScale" thumbnailCustomization={thumbnailCustomization} setThumbnailCustomization={setThumbnailCustomization} selectedType={selectedType} selectedCameraType={selectedCameraType}/>
        <CustomizationSlider name="FOV" min={15} max={45} normal={28.751935958862305} property="fieldOfViewDeg" thumbnailCustomization={thumbnailCustomization} setThumbnailCustomization={setThumbnailCustomization} selectedType={selectedType} selectedCameraType={selectedCameraType}/>
        <div className="adjust-line" style={{margin: 0}}></div>
        <AdjustmentBottom thumbnailCustomization={thumbnailCustomization} selectedType={selectedType} setSelectedType={setSelectedType}/>
    </>
}

export default function ThumbnailAdjustment({isOpen, resetCount}: {isOpen: boolean, resetCount: number}): React.JSX.Element {
    const outfit = useContext(OutfitContext)
    const outfitFunc = useContext(OutfitFuncContext)

    const [top, setTop] = useState<number>(0)

    const [initialCustomization, setInitialCustomization] = useState<ThumbnailCustomizations_Result | undefined>(undefined)
    const [loadingCustomizations, setLoadingCustomizations] = useState<boolean>(false)
    const [loadedCustomizations, setLoadedCustomizations] = useState<boolean>(false)
    const [headshotCustomization, setHeadshotCustomization] = useState<ThumbnailCustomization>(new ThumbnailCustomization(ThumbnailCustomizationType.AvatarHeadshot))
    const [avatarCustomization, setAvatarCustomization] = useState<ThumbnailCustomization>(new ThumbnailCustomization(ThumbnailCustomizationType.Avatar))

    const [selectedScreen, setSelectedScreen] = useState<"emote" | "camera">("emote")
    const [selectedType, _setSelectedType] = useState<SelectedType>("Head")
    const lastSelectedType = useRef<SelectedType>("Head")

    const lastResetCount = useRef(0)
    const lastHeadshotThumbnailCustomization = useRef<ThumbnailCustomization>(new ThumbnailCustomization(ThumbnailCustomizationType.AvatarHeadshot))
    const lastAvatarThumbnailCustomization = useRef<ThumbnailCustomization>(new ThumbnailCustomization(ThumbnailCustomizationType.Avatar))
    const lastIsOpen = useRef<boolean>(false)

    const avatarPreview = document.getElementById("avatar-preview")

    const playerAvatarType = outfit.playerAvatarType
    const thumbnailCustomization = lastSelectedType.current === "Fullbody" ? avatarCustomization : headshotCustomization

    const selectedCameraType: SelectedCameraType = thumbnailCustomization.distanceScale < 0 ? "Legacy" : "Custom"

    //update animation
    const updateAnimation = useCallback((newCustomization: ThumbnailCustomization, selectedType: SelectedType, selectedCameraType: SelectedCameraType) => {
        if (isOpen) {
            if (newCustomization.emoteAssetId > 0 && playerAvatarType === AvatarType.R15 && !(selectedCameraType === "Legacy" && selectedType === "Head")) {
                outfitFunc.setAnimName(`emote.${newCustomization.emoteAssetId}`, true)
            } else {
                outfitFunc.setAnimName(selectedType === "Fullbody" ? "pose" : "", true)
            }
        }
    }, [outfitFunc, isOpen, playerAvatarType])

    //update camera when changing type
    const setSelectedType = useCallback((newValue: SelectedType) => {
        if (newValue !== "Both") {
            lastSelectedType.current = newValue
        }

        const newCustomization = newValue === "Fullbody" ? avatarCustomization : headshotCustomization

        const newSelectedCameraType: SelectedCameraType = newCustomization.distanceScale < 0 ? "Legacy" : "Custom"
        if (isOpen) {
            const newCameraData = getCameraData().clone()
            newCameraData.transition(getCameraTypeName(newValue, newSelectedCameraType))
            newCameraData.thumbnailFov = newCustomization.fieldOfViewDeg
            newCameraData.yRot = newCustomization.yRotDeg
            newCameraData.distanceScale = newCustomization.distanceScale
            setCameraData(newCameraData)

            updateAnimation(thumbnailCustomization, newValue, selectedCameraType)
        }

        _setSelectedType(newValue)
    }, [avatarCustomization, headshotCustomization, selectedCameraType, thumbnailCustomization, updateAnimation, isOpen])

    //update animation lock
    useEffect(() => {
        const emoteId = thumbnailCustomization.emoteAssetId

        
        let lockData = lockDataMap.get(emoteId)
        if (!lockData) {
            if (emoteId > 0) {
                API.Asset.GetRBX(`rbxassetid://${emoteId}`).then((rbx) => {
                    if (rbx instanceof Response) return

                    lockData = new AnimLock()
                    lockData.locked = true

                    const root = rbx.generateTree()
                    const animation = root.FindFirstChildOfClass("Animation")
                    if (animation) {
                        lockData.lockType = "time"

                        const thumbnailTime = animation.FindFirstChild("ThumbnailTime")
                        if (thumbnailTime) {
                            lockData.value = thumbnailTime.PropOrDefault("Value", 0) as number
                        } else {
                            lockData.value = -1
                        }

                        const thumbnailKeyframe = animation.FindFirstChild("ThumbnailKeyframe")
                        if (thumbnailKeyframe) {
                            lockData.lockType = "keyframe"
                            lockData.value = thumbnailKeyframe.PropOrDefault("Value", 0) as number
                        }

                        const animationId = animation.PropOrDefault("AnimationId", "") as string
                        if (animationId.length > 0) {
                            API.Asset.GetRBX(animationId) //to preload animation so transition doesnt look weird
                        }
                    }

                    if (isOpen) outfitFunc.setAnimLock(lockData)
                    lockDataMap.set(emoteId, lockData)
                })
            } else {
                lockData = new AnimLock()
                lockData.locked = true
                lockData.lockType = "time"
                lockData.value = -1

                if (isOpen) outfitFunc.setAnimLock(lockData)
                lockDataMap.set(emoteId, lockData)
            }
        } else {
            if (isOpen) outfitFunc.setAnimLock(lockData)
        }
        

    }, [thumbnailCustomization, outfitFunc, isOpen])

    //update thumbnail customization and camera to match
    const setThumbnailCustomization = useCallback((newCustomization: ThumbnailCustomization) => {
        if (newCustomization.thumbnailType === ThumbnailCustomizationType.AvatarHeadshot) {
            lastHeadshotThumbnailCustomization.current = newCustomization
            setHeadshotCustomization(newCustomization)
        } else if (newCustomization.thumbnailType === ThumbnailCustomizationType.Avatar) {
            lastAvatarThumbnailCustomization.current = newCustomization
            setAvatarCustomization(newCustomization)
        }

        const newSelectedCameraType: SelectedCameraType = newCustomization.distanceScale < 0 ? "Legacy" : "Custom"

        if (isOpen) {
            const newCameraData = getCameraData().clone()
            newCameraData.distanceScale = newCustomization.distanceScale
            newCameraData.thumbnailFov = newCustomization.fieldOfViewDeg
            newCameraData.yRot = newCustomization.yRotDeg
            newCameraData.transition(getCameraTypeName(selectedType, newSelectedCameraType))
            setCameraData(newCameraData)
            updateAnimation(newCustomization, selectedType, newSelectedCameraType)
        }
    }, [updateAnimation, selectedType, isOpen])

    //update selected camera type
    const setSelectedCameraType = useCallback((newValue: SelectedCameraType) => {
        const newCustomization = thumbnailCustomization.clone()
        newCustomization.distanceScale = newValue === "Custom" ? Math.abs(newCustomization.distanceScale) : -Math.abs(newCustomization.distanceScale)
        setThumbnailCustomization(newCustomization)

        if (isOpen) {
            const newCameraData = getCameraData().clone()
            newCameraData.transition(getCameraTypeName(selectedType, newValue))
            setCameraData(newCameraData)
            updateAnimation(newCustomization, selectedType, newValue)
        }
    }, [selectedType, setThumbnailCustomization, thumbnailCustomization, updateAnimation, isOpen])

    //get thumbnail customizations
    useEffect(() => {
        if (!loadedCustomizations && !loadingCustomizations) {
            setLoadingCustomizations(true)
            API.Avatar.GetThumbnailCustomizations().then((newThumbnailCustomizations) => {
                setLoadingCustomizations(false)
                if (newThumbnailCustomizations instanceof Response) return
                if (!initialCustomization) {
                    setInitialCustomization(newThumbnailCustomizations)
                }

                setLoadedCustomizations(true)

                for (const customization of newThumbnailCustomizations.avatarThumbnailCustomizations) {
                    if (customization.camera.distanceScale >= 0) {
                        const newCustomization = new ThumbnailCustomization(customization.thumbnailType)
                        newCustomization.distanceScale = customization.camera.distanceScale
                        newCustomization.emoteAssetId = customization.emoteAssetId
                        newCustomization.fieldOfViewDeg = customization.camera.fieldOfViewDeg
                        newCustomization.yRotDeg = customization.camera.yRotDeg

                        setThumbnailCustomization(newCustomization)
                        updateAnimation(newCustomization, selectedType, selectedCameraType)
                    } else {
                        setThumbnailCustomization(customization.thumbnailType === ThumbnailCustomizationType.AvatarHeadshot ? headshotCustomization : avatarCustomization)
                    }
                }
            })
        }
    }, [avatarCustomization, headshotCustomization, initialCustomization, loadedCustomizations, loadingCustomizations, setThumbnailCustomization, updateAnimation, selectedType, selectedCameraType])

    //reset to initial thumbnail customization
    useEffect(() => {
        if (initialCustomization && resetCount !== lastResetCount.current) {
            lastResetCount.current = resetCount
            for (const customization of initialCustomization.avatarThumbnailCustomizations) {
                if (
                    customization.thumbnailType === ThumbnailCustomizationType.Avatar && selectedType === "Fullbody" ||
                    customization.thumbnailType === ThumbnailCustomizationType.AvatarHeadshot && selectedType === "Head"
                ) {
                    if (customization.camera.distanceScale >= 0) {
                        const newCustomization = new ThumbnailCustomization(customization.thumbnailType)
                        newCustomization.distanceScale = customization.camera.distanceScale
                        newCustomization.emoteAssetId = customization.emoteAssetId
                        newCustomization.fieldOfViewDeg = customization.camera.fieldOfViewDeg
                        newCustomization.yRotDeg = customization.camera.yRotDeg

                        setThumbnailCustomization(newCustomization)
                        updateAnimation(newCustomization, selectedType, selectedCameraType)
                    } else {
                        setThumbnailCustomization(new ThumbnailCustomization(customization.thumbnailType))
                    }
                }
            }
        }
    }, [avatarCustomization, headshotCustomization, initialCustomization, resetCount, setThumbnailCustomization, updateAnimation, selectedType, selectedCameraType])

    //update for open/close
    useEffect(() => {
        if (lastIsOpen.current !== isOpen) {
            const cameraData = getCameraData()

            if (isOpen && (cameraData.type !== "AvatarHeadshot" && cameraData.type !== "Avatar" && cameraData.type !== "AvatarHeadshotLegacy" && cameraData.type !== "AvatarLegacy")) { // on opening
                outfitFunc.setCanSetAnimName(false)

                const newCameraData = cameraData.clone()
                newCameraData.transition(getCameraTypeName(selectedType, selectedCameraType))
                setCameraData(newCameraData)

                const plane = RBXRenderer.plane
                const shadowPlane = RBXRenderer.shadowPlane
                if (plane) plane.visible = false
                if (shadowPlane) shadowPlane.visible = false

                updateAnimation(headshotCustomization, selectedType, selectedCameraType)
            } else if (!isOpen && (cameraData.type !== "Editor")) { // on closing
                outfitFunc.setCanSetAnimName(true)

                const newCameraData = cameraData.clone()
                newCameraData.transition("Editor")
                setCameraData(newCameraData)

                const plane = RBXRenderer.plane
                const shadowPlane = RBXRenderer.shadowPlane
                if (plane) plane.visible = true
                if (shadowPlane) shadowPlane.visible = true

                outfitFunc.setAnimLock(new AnimLock())
                outfitFunc.setAnimName(`idle`, true)
            }

            lastIsOpen.current = isOpen
        }
    }, [isOpen, outfitFunc, headshotCustomization, updateAnimation, selectedType, selectedCameraType])

    //update animation
    useEffect(() => {
        updateAnimation(thumbnailCustomization, selectedType, selectedCameraType)
    }, [playerAvatarType, updateAnimation, thumbnailCustomization, selectedType, selectedCameraType])

    //update top
    useEffect(() => {
        const avatarPreview = document.getElementById("avatar-preview")
        const avatarPreviewBottom = avatarPreview?.getBoundingClientRect().bottom

        if (avatarPreviewBottom) {
            const newTop = avatarPreviewBottom
            if (newTop !== top) {
                setTop(newTop)
            }
        }
    }, [setTop, top, isOpen])

    //control using viewport
    useEffect(() => {
        if (!avatarPreview || !isOpen) return

        function onMouseMove(e: MouseEvent) {
            if (selectedCameraType === "Legacy") return
            if (!avatarPreview || e.target !== avatarPreview && avatarPreview.querySelector("canvas") !== e.target) return
            if (e.buttons === 1) {
                e.preventDefault()
                const thumbnailCustomization = selectedType === "Head" ? lastHeadshotThumbnailCustomization.current : lastAvatarThumbnailCustomization.current
                const newYRot = thumbnailCustomization.yRotDeg - e.movementX / 2.5

                const newThumbnailCustomization = thumbnailCustomization.clone()
                newThumbnailCustomization.yRotDeg = specialClamp(newYRot, -60, 60)
                setThumbnailCustomization(newThumbnailCustomization)
            }
        }

        function onWheel(e: WheelEvent) {
            if (selectedCameraType === "Legacy") return
            if (!avatarPreview || e.target !== avatarPreview && avatarPreview.querySelector("canvas") !== e.target) return
            e.preventDefault()
            const thumbnailCustomization = selectedType === "Head" ? lastHeadshotThumbnailCustomization.current : lastAvatarThumbnailCustomization.current
            const newDistance = thumbnailCustomization.distanceScale + e.deltaY / 500

            const newThumbnailCustomization = thumbnailCustomization.clone()
            newThumbnailCustomization.distanceScale = specialClamp(newDistance, 0.5, 2.5)
            setThumbnailCustomization(newThumbnailCustomization)
        }

        avatarPreview.addEventListener("mousemove", onMouseMove, { passive: false })
        avatarPreview.addEventListener("wheel", onWheel, { passive: false })

        return () => {
            avatarPreview.removeEventListener("mousemove", onMouseMove)
            avatarPreview.removeEventListener("wheel", onWheel)
        }
    }, [avatarPreview, setThumbnailCustomization, isOpen, selectedType, selectedCameraType])

    return <>
        <div className={`thumbnail-adjustment${isOpen ? " open" : ""}`} style={{top: `${top}px`}}>
            {thumbnailCustomization ? 
                <>
                    <div className="choice-button-container">
                        <Tooltip id="camera-type"/>
                        <SelectInput 
                            data-tooltip-place='top' data-tooltip-id="camera-type" data-tooltip-content="Camera type to use"
                            value={selectedCameraType} setValue={setSelectedCameraType as (a: string) => void} alternatives={["Custom", "Legacy"]}
                            style={{ 
                                margin: 0,
                                marginRight: "auto",
                            }}
                        />
                        <RadialButton
                            className={`roboto-600 choice-button${selectedScreen === "emote" ? " selected":""}`}
                            onClick={()=>{setSelectedScreen("emote")}}
                            style={{opacity: selectedCameraType === "Legacy" && selectedType === "Head" ? 0.25 : 1}}
                        >Emote</RadialButton>
                        <RadialButton
                            className={`roboto-600 choice-button${selectedScreen === "camera" ? " selected":""}`}
                            onClick={()=>{setSelectedScreen("camera")}}
                            style={{opacity: selectedCameraType === "Legacy" ? 0.25 : 1}}
                        >Camera</RadialButton>
                    </div>
                    <div className="adjust-line" style={{margin: 0}}></div>
                    {selectedScreen === "emote" ? 
                        <EmoteAdjustment thumbnailCustomization={thumbnailCustomization} setThumbnailCustomization={setThumbnailCustomization} selectedType={selectedType} setSelectedType={setSelectedType}/> :
                        <CameraAdjustment thumbnailCustomization={thumbnailCustomization} setThumbnailCustomization={setThumbnailCustomization} selectedType={selectedType} setSelectedType={setSelectedType} selectedCameraType={selectedCameraType}/>
                    }
                </>
            : null}
        </div>
    </>
}
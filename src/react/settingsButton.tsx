import { useContext, useEffect, useRef, useState } from "react"
import ToggleButton from "./generic/toggleButton"
import RadialButton from "./generic/radialButton";
import Icon from "./generic/icon";
import { Tooltip } from "react-tooltip";
import { setSetting } from "./generic/settings";
import { API, BodyColor3s, LocalOutfit, Outfit, Wait, download } from "roavatar-renderer";
import { ROAVATAR_API } from "./generic/roavatar-api";
import { AlertContext } from "./context/alert-context";
import { AuthContext } from "./context/auth-context";

declare const browser: typeof chrome;

function SettingsToggle({text, storage, defaultValue}: {text: string, storage: string, defaultValue: boolean}): React.JSX.Element {
    const [value, _setValue] = useState(defaultValue)

    useEffect(() => {
        (chrome || browser).storage.local.get([storage]).then((result) => {
            let value = defaultValue

            const storageResult = result[storage]
            if (storageResult !== undefined && storageResult !== null) {
                value = storageResult as boolean
            }

            _setValue(value)
        })
    })

    function setValue(newValue: boolean) {
        _setValue(newValue);
        setSetting(storage, newValue)
    }

    return <div className="setting-row">
            <span className="setting-name roboto-400">{text}</span>
            <ToggleButton value={value} setValue={setValue}></ToggleButton>
        </div>
}

export default function SettingsButton(): React.JSX.Element {
    const alert = useContext(AlertContext)
    const auth = useContext(AuthContext)

    const [settingsOpen, setSettingsOpen] = useState(false)
    const [deletionOpen, setDeletionOpen] = useState(false)
    const [transferStatus, setTransferStatus] = useState("")
    const [verificationKey, setVerificationKey] = useState<string | undefined>(undefined)
    const [isVerifying, setIsVerifying] = useState<boolean>(false)
    const [isDeleting, setIsDeleting] = useState<boolean>(false)
    const [hasDeleted, setHasDeleted] = useState<boolean>(false)

    const settingsDialogRef = useRef<HTMLDialogElement>(null)
    const deletionDialogRef = useRef<HTMLDialogElement>(null)
    const importInputRef = useRef<HTMLInputElement>(null)

    //export local outfits to a json file 
    async function exportLocalOutfits() {
        try {
            const localOutfits = await API.LocalOutfit.GetLocalOutfits()
            const outfits = localOutfits.map(outfit => outfit.toJson())
            download("localOutfits.json", JSON.stringify(outfits))
            setTransferStatus(`Exported ${outfits.length} outfits`)
        } catch (e) {
            console.error(e)
            setTransferStatus("Export failed")
        }
    }

    //import local outfits from a json file, merges with existing ones
    async function importLocalOutfits(file: File) {
        try {
            const obj = JSON.parse(await file.text())
            if (!Array.isArray(obj)) throw new Error("Invalid file")

            const existing = await API.LocalOutfit.GetLocalOutfits()
            const seen = new Set(existing.map(o => `${o.name}|${o.date}`))
            const merged = existing.slice()

            let added = 0
            for (const outfitData of obj) {
                const localOutfit = new LocalOutfit(new Outfit())
                localOutfit.fromJson(outfitData)
                const key = `${localOutfit.name}|${localOutfit.date}`
                if (seen.has(key) || merged.length >= 1000) continue
                seen.add(key)
                merged.push(localOutfit)
                added++
            }

            await API.LocalOutfit.SetLocalOutfits(merged)
            setTransferStatus(`Imported ${added} outfits, reloading...`)
            setTimeout(() => {window.location.reload()}, 1000)
        } catch (e) {
            console.error(e)
            setTransferStatus("Import failed, invalid file")
        }
    }

    //update dialog
    useEffect(() => {
        if (settingsOpen) {
            settingsDialogRef.current?.showModal()
        } else {
            settingsDialogRef.current?.close()
        }
    }, [settingsOpen])

    //update dialog
    useEffect(() => {
        if (deletionOpen) {
            deletionDialogRef.current?.showModal()
        } else {
            deletionDialogRef.current?.close()
        }
    }, [deletionOpen])

    return <>
        {/*Settings button*/}
        <RadialButton className="left-top-button icon-button" data-tooltip-content="Settings" data-tooltip-id="bottom-settings-button" onClick={() => {setSettingsOpen(true)}}>
            <Icon>settings</Icon>
        </RadialButton>
        <Tooltip id="bottom-settings-button"/>

        {/*Settings menu*/}
        <dialog style={settingsOpen ? {opacity: 1} : {display: "none", opacity: 0}} ref={settingsDialogRef} onCancel={() => {setSettingsOpen(false)}}>
            {/*Title and exit button*/}
            <div className="dialog-top">
                <span className="dialog-title roboto-700" style={{margin:0}}>Settings</span>
                <button title="Close" style={{height: "3em"}} className="exit-button icon-button" onClick={() => {setSettingsOpen(false)}}>
                    <Icon>close</Icon>
                </button>
            </div>
            
            {/*Actual settings*/}
            <div className="dialog-line"></div>
            <SettingsToggle text={"High graphics (requires refresh)"} storage="s-postprocessing" defaultValue={false}/>
            <SettingsToggle text={"High layered clothing quality"} storage="s-rbfquality" defaultValue={false}/>
            <div className="dialog-line"></div>
            <SettingsToggle text={"Save avatar automatically"} storage="s-autosave" defaultValue={false}/>
            <SettingsToggle text={"Make RoAvatar default avatar editor"} storage="s-default" defaultValue={true}/>
            <SettingsToggle text={"Show last unsaved outfit when editor is opened"} storage="s-recovery-outfit" defaultValue={true}/>
            <SettingsToggle text={"Show changelog after update"} storage="s-show-changelog" defaultValue={true}/>
            <SettingsToggle text={"Show worn item counters"} storage="s-show-accessory-counter" defaultValue={false}/>
            <div className="dialog-line"></div>
            <SettingsToggle text={"Show avatar history on profiles (API)"} storage="s-avatar-history" defaultValue={true}/>
            <SettingsToggle text={"Show avatars made with item in marketplace (API)"} storage="s-avatars-made-with" defaultValue={true}/>
            <div className="dialog-line"></div>
            <div className="setting-row">
                <span className="setting-name roboto-400">Saved avatars (local)</span>
                <div className="dialog-actions">
                    <RadialButton className="dialog-confirm roboto-600" onClick={() => {exportLocalOutfits()}}>Export</RadialButton>
                    <RadialButton className="dialog-confirm roboto-600" onClick={() => {importInputRef.current?.click()}}>Import</RadialButton>
                </div>
                <input ref={importInputRef} type="file" accept=".json,application/json" style={{display: "none"}} onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ""
                    if (file) importLocalOutfits(file)
                }}/>
            </div>
            {transferStatus ? <span className="dialog-text roboto-400">{transferStatus}</span> : null}
            <div className="setting-row">
                <span className="setting-name roboto-400">Delete my avatar history (API)</span>
                <div className="dialog-actions">
                    <RadialButton className="dialog-confirm roboto-600" style={{backgroundColor: "rbg(255,89,89)"}} 
                    onClick={() => {
                        setDeletionOpen(true)
                    }}
                    >Delete & Disable (PERMANENT)</RadialButton>
                </div>
            </div>
        </dialog>

        {/**Deletion menu */}
        <dialog style={deletionOpen ? {opacity: 1} : {display: "none", opacity: 0}} ref={deletionDialogRef} onCancel={() => {setDeletionOpen(false)}}>
            {/*Title and exit button*/}
            <div className="dialog-top">
                <span className="dialog-title roboto-700" style={{margin:0}}>Delete Avatar History</span>
                <button title="Close" style={{height: "3em"}} className="exit-button icon-button" onClick={() => {setDeletionOpen(false)}}>
                    <Icon>close</Icon>
                </button>
            </div>
            <div className="dialog-line"></div>
            {hasDeleted ? <>
                <span className="dialog-text dialog-text-margin roboto-400" style={{marginTop: "5px"}}>
                    Deletion request sent! The avatar history will be deleted soon. <br></br>
                    <br></br>
                    You can now close this window.
                </span>
            </> : 
            <>{!verificationKey ? <>
                <span className="dialog-text dialog-text-margin roboto-400" style={{marginTop: "5px"}}>
                    Before deletion can occur RoAvatar's server needs to verify it's your avatar history you are deleting.<br></br>
                    When you click "Verify" the extension automatically does a small update to your torso color and then <br></br>
                    switches back so the server knows you are the one in control of the avatar history you're trying to delete.
                </span>
                <div className="dialog-line"></div>
                <div className="dialog-actions">
                    <RadialButton className="dialog-confirm roboto-600" onClick={async () => {
                        if (isVerifying) return

                        setIsVerifying(true)
                        const userInfo = await API.Users.GetUserInfo()
                        if (!userInfo || !auth) {
                            if (alert) alert("Failed to verify, try again later (1)", 10000, false)
                            setIsVerifying(false)
                            return
                        }

                        const userId = userInfo.id

                        const verificationColor = await ROAVATAR_API.verification.getColor(userId)
                        if (verificationColor instanceof Response) {
                            if (alert) alert("Failed to verify, try again later (2)", 10000, false)
                            setIsVerifying(false)
                            return
                        }

                        const color = verificationColor.color
                        const key0 = verificationColor.key

                        const avatar = await API.Avatar.GetAvatarModel()
                        if (avatar instanceof Response) {
                            if (alert) alert("Failed to verify, try again later (3)", 10000, false)
                            setIsVerifying(false)
                            return
                        }

                        const originalColors = avatar.outfit.bodyColors.clone()

                        const bodyColorsHex = avatar.outfit.bodyColors.toHexJson()
                        bodyColorsHex.torsoColor = color

                        avatar.outfit.bodyColors = new BodyColor3s()
                        avatar.outfit.bodyColors.fromJson(bodyColorsHex)

                        const updateResult = await API.Avatar.WearOutfit(auth, avatar.outfit, false)
                        if (!updateResult[0]) {
                            if (alert) alert("Failed to verify, try again later (4)", 10000, false)
                            setIsVerifying(false)
                            return
                        }

                        await Wait(1)

                        const verificationResult = await ROAVATAR_API.verification.verifyColor(userId, key0)
                        if (verificationResult instanceof Response) {
                            if (alert) alert("Failed to verify, try again later (5)", 10000, false)
                            setIsVerifying(false)
                            return
                        }

                        setVerificationKey(verificationResult.data)

                        avatar.outfit.bodyColors = originalColors

                        const updateResult2 = await API.Avatar.WearOutfit(auth, avatar.outfit, false)
                        if (!updateResult2[0]) {
                            if (alert) alert(`Verification successful, but failed to restore original torso color sorry!`, 10000, true)
                            setIsVerifying(false)
                            return
                        }
                        setIsVerifying(false)
                    }}>{!isVerifying ? "Verify" : "Verifying..."}</RadialButton>
                </div>
            </> : <>
                <span className="dialog-text dialog-text-margin roboto-400" style={{marginTop: "5px"}}>
                    Pressing "Delete & Disable" will permanently delete and disable your avatar history after the full<br></br>
                    verification has passed.
                </span>
                <div className="dialog-line"></div>
                <div className="dialog-actions">
                    <RadialButton className="dialog-confirm roboto-600" style={{backgroundColor: "rbg(255,89,89)"}} onClick={async () => {
                        if (isDeleting) return

                        setIsDeleting(true)
                        
                        const userInfo = await API.Users.GetUserInfo()
                        if (!userInfo) {
                            if (alert) alert("Failed to delete, try again later (1)", 10000, false)
                            setIsDeleting(false)
                            return
                        }

                        const userId = userInfo.id

                        const canDelete = await ROAVATAR_API.deletion.available(userId)
                        if (canDelete instanceof Response) {
                            if (alert) alert("Failed to delete, try again later (2)", 10000, false)
                            setIsDeleting(false)
                            return
                        } else {
                            if (!canDelete.status) {
                                if (alert) alert("There is no data to delete, nothing changed", 100000, false, true)
                                setIsDeleting(false)
                                return
                            }
                        }

                        const deletionResult = await ROAVATAR_API.deletion.delete(userId, verificationKey)
                        if (deletionResult instanceof Response) {
                            if (alert) alert("Failed to delete, try again later (3)", 10000, false)
                            setIsDeleting(false)
                            return
                        }

                        setIsDeleting(false)
                        setHasDeleted(true)
                    }}>{!isDeleting ? "Delete & Disable" : "Deleting..."}</RadialButton>
                </div>
            </>}</>}
        </dialog>
    </>
}

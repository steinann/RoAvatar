import { useContext, useEffect, useRef, useState } from "react";
import { AccessoryAdjustment, type AdjustType } from "./accessoryAdjustment";
import OrderAdjustment from "./orderAdjustment";
import Icon from "./generic/icon";
import ThumbnailAdjustment from "./thumbnailAdjustment";
import { API, cleanString } from "roavatar-renderer";
import { Tooltip } from "react-tooltip";
import { getCameraData, setCameraData } from "./generic/cameraData";
import GPose from "./gpose";
import { OutfitFuncContext } from "./context/outfit-context";
import { AlertContext } from "./context/alert-context";

type ButtonType = "adjust" | "order" | "thumbnail" | "gpose"

function MenuIcon({title, open, buttonOpen, type, icon, toggleButton, onClick}: {title: string, open: boolean, buttonOpen: boolean, type: ButtonType, icon: string, toggleButton: (a: ButtonType) => void, onClick?: (e: React.MouseEvent) => void}): React.JSX.Element {
    return <>
        <button
            /*title={title}*/
            data-tooltip-id={"adjust-" + cleanString(title)}
            data-tooltip-content={title}
            className={`menu-icon menu-adjust${open ? " menu-icon-active" : ""}${buttonOpen && !open ? " menu-icon-inactive":""}`}
            onClick={onClick || (() => {toggleButton(type)})}>
            <Icon>{icon}</Icon>
        </button>
        <Tooltip id={"adjust-" + cleanString(title)}/>
    </>
}

export function AvatarAdjustment(): React.JSX.Element {
    const outfitFunc = useContext(OutfitFuncContext)
    const alert = useContext(AlertContext)

    const [open, setOpen] = useState(false)
    const [buttonOpen, setButtonOpen] = useState(false)
    const [currentButton, setCurrentButton] = useState<ButtonType>("adjust")

    const [adjustType, setAdjustType] = useState<AdjustType>("position")
    const [thumbnailResetCount, setThumbnailResetCount] = useState<number>(0) //hacky

    const menuRef = useRef<HTMLUListElement>(null)

    function toggleButton(type: ButtonType) {
        if (currentButton === type && buttonOpen) {
            setButtonOpen(false)
        } else {
            setButtonOpen(true)
            setCurrentButton(type)
        }
    }

    //update adjustment type
    useEffect(() => {
        const newCameraData = getCameraData().clone()
        newCameraData.adjustmentType = adjustType
        setCameraData(newCameraData)
    }, [adjustType])

    //update adjustment open
    useEffect(() => {
        const newCameraData = getCameraData().clone()
        newCameraData.adjustmentOpen = buttonOpen && currentButton === "adjust"
        setCameraData(newCameraData)
    }, [buttonOpen, currentButton])

    //close when click outside preview
    useEffect(() => {
        const menuElement = menuRef.current

        const mouseUpListener = (e: MouseEvent) => {
            if (menuElement && !menuElement.contains(e.target as HTMLElement) && !buttonOpen) {
                setOpen(false)
            }
        }

        document.addEventListener("mouseup", mouseUpListener)
        
        return () => {
            document.removeEventListener("mouseup", mouseUpListener)
        }
    })

    const adjustOpen = buttonOpen && currentButton === "adjust"
    const orderOpen = buttonOpen && currentButton === "order"
    const thumbnailOpen = buttonOpen && currentButton === "thumbnail"
    const gposeOpen = buttonOpen && currentButton === "gpose"

    return <>
        <ul ref={menuRef} className='menu-icons'>
            {/*Hamburger menu*/}
            <ul className='inner-menu-icons first-menu-icons'>
                <button data-tooltip-id={"adjust-menu"}
                    data-tooltip-content={open ? "Close Menu" : "Open Menu"}
                    className={`menu-icon menu-open${buttonOpen ? " menu-icon-inactive":""}`}
                    onClick={() => {setOpen(!open)}}>
                    <Icon>{open ? "close" : "menu"}</Icon>
                </button>
                <Tooltip id="adjust-menu"/>
                <ul className={`small-menu-icons${open ? "" : " icons-collapsed"}`}>
                    <MenuIcon title="Accessory Adjustment" type="adjust" icon="eyeglasses_2" open={adjustOpen} buttonOpen={buttonOpen} toggleButton={toggleButton}/>
                    <MenuIcon title="Layered Item Order" type="order" icon="apparel" open={orderOpen} buttonOpen={buttonOpen} toggleButton={toggleButton}/>
                    <MenuIcon title="Profile Picture" type="thumbnail" icon="account_circle" open={thumbnailOpen} buttonOpen={buttonOpen} toggleButton={toggleButton}/>
                    <MenuIcon title="Screenshot Mode" type="gpose" icon="photo_camera_front" open={gposeOpen} buttonOpen={buttonOpen} toggleButton={toggleButton}/>
                    
                    { Math.random() > 10 ? <MenuIcon title="Reset Avatar" type="adjust" icon="refresh" open={false} buttonOpen={buttonOpen} toggleButton={toggleButton} onClick={() => {
                        API.Avatar.GetAvatarModel().then((outfitModel) => {
                            if (outfitModel instanceof Response) {
                                if (alert) alert("Failed to get current avatar", 3000, false)
                                return
                            }

                            outfitFunc.setOutfitModel(outfitModel)
                        })
                    }}/> : null}
                </ul>
            </ul>
            {/*Accessory adjustment buttons*/}
            <ul className={`inner-menu-icons adjust-menu-icons${adjustOpen ? "" : " icons-collapsed"}`}>
                <button data-tooltip-place='right' data-tooltip-id="accessory-adjustment-tooltip" data-tooltip-content="Move" className={`menu-icon menu-adjust-move${adjustType === "position" ? " menu-icon-active" : ""}`} onClick={() => {setAdjustType("position")}}><Icon>drag_pan</Icon></button>
                <button data-tooltip-place='right' data-tooltip-id="accessory-adjustment-tooltip" data-tooltip-content="Rotate" className={`menu-icon menu-adjust-rotate${adjustType === "rotation" ? " menu-icon-active" : ""}`} onClick={() => {setAdjustType("rotation")}}><Icon>autorenew</Icon></button>
                <button data-tooltip-place='right' data-tooltip-id="accessory-adjustment-tooltip" data-tooltip-content="Scale" className={`menu-icon menu-adjust-scale${adjustType === "scale" ? " menu-icon-active" : ""}`} onClick={() => {setAdjustType("scale")}}><Icon>expand_content</Icon></button>
                <Tooltip id="accessory-adjustment-tooltip"/>
            </ul>
            {/*Thumbnail adjustment buttons*/}
            <ul className={`inner-menu-icons adjust-menu-icons${thumbnailOpen ? "" : " icons-collapsed"}`}>
                <button data-tooltip-place='right' data-tooltip-id="thumbnail-adjustment-tooltip" data-tooltip-content="Discard changes" className='menu-icon' onClick={() => {
                    setThumbnailResetCount(thumbnailResetCount + 1)
                }}>
                    <Icon>refresh</Icon>
                </button>
                <Tooltip id="thumbnail-adjustment-tooltip"/>
            </ul>
        </ul>

        {/*Adjustment menus*/}
        <AccessoryAdjustment isOpen={adjustOpen} adjustType={adjustType}/>
        <OrderAdjustment isOpen={orderOpen}/>
        <ThumbnailAdjustment isOpen={thumbnailOpen} resetCount={thumbnailResetCount}/>
        <GPose isOpen={gposeOpen}/>
    </>
}
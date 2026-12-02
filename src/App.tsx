import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import { AuthContext } from './react/context/auth-context'
import { AnimLock, OutfitContext, OutfitFuncContext } from './react/context/outfit-context'
import AvatarPreview from './react/avatarPreview'
import BarCategory from './react/barCategory'
import ItemCategory from './react/itemCategory'
import SaveButton from './react/saveButton'
import UndoRedo from './react/undoRedo'
import SpecialCategory from './react/specialCategory'
import ItemCard from './react/itemCard'
import { AvatarAdjustment } from './react/avatarAdjustment'
import MarketplaceCategory from './react/marketplaceCategory'
import RadialButton from './react/generic/radialButton'
import SearchFilter from './react/searchFilter'
import SettingsButton from './react/settingsButton'
import ShareButton from './react/shareButton'
import TryInGameButton from './react/tryInGame'
import Tip from './react/generic/tip'
import { AlertContext } from './react/context/alert-context'
import InfoButton from './react/infoButton'
import { Outfit, OutfitModel, Authentication, type NavigationMenuItems, type Search_Payload, DefaultSearchData, AvatarType, CategoryDictionary, API, SpecialInfo, FLAGS, ItemInfo, SortInfo, arrayBufferToBase64, base64ToArrayBuffer, RBXRenderer, SortDivision, Instance } from 'roavatar-renderer'
import CaptureButton from './react/captureButton'
import { Tooltip } from 'react-tooltip'
import PluginButton from './react/pluginButton'
import RecoveryOutfit from './react/recoveryOutfit'
import AnimationPicker from './react/animationPicker'
import DiscordButton from './react/discordButton'
import { ROAVATAR_API } from './react/generic/roavatar-api'
import BuyItemsButton from './react/buyItems'
import { CONFIG } from './react/generic/config'
import VersionPopup from './react/versionPopup'
import WornItemCounters from './react/wornItemCounters'

declare const browser: typeof chrome;

const outfitModelHistory: OutfitModel[] = []

let lastAlertTimeout: number | undefined = undefined

const nameToCategory = new Map<string,string>()

function App() {
  const [auth, setAuth] = useState<Authentication | undefined>(undefined)
  const [outfitModel, _setOutfitModel] = useState<OutfitModel>(new OutfitModel())
  const outfit = outfitModel.outfit
  //const [outfit, _setOutfit] = useState<Outfit>(new Outfit())
  const [navigationMenuItems, setNavigationMenuItems] = useState<NavigationMenuItems | undefined>(undefined)

  const [currentRig, setCurrentRig] = useState<Instance | undefined>(undefined)
  const [currentAnimName, _setCurrentAnimName] = useState<string>("idle")
  const [canSetAnimName, setCanSetAnimName] = useState<boolean>(true)
  const [animLock, setAnimLock] = useState<AnimLock>(new AnimLock())

  const [canUndo, setCanUndo] = useState<boolean>(false)
  const [canRedo, setCanRedo] = useState<boolean>(false)
  const [historyIndex, setHistoryIndex] = useState<number>(-1)
  const [saveAlwaysOn, setSaveAlwaysOn] = useState<boolean>(false)

  const [categorySource, _setCategorySource] = useState<string>("Inventory")
  const [categoryType, _setCategoryType] = useState<string>("Recent") //Recent
  const [subCategoryType, _setSubCategoryType] = useState<string | undefined>("All") //All

  const [searchData, setSearchData] = useState<Search_Payload>({taxonomy: "", salesTypeFilter: 1})
  const [searchKeyword, setSearchKeyword] = useState<string | undefined>(undefined)
  const [tempSearchKeyword, setTempSearchKeyword] = useState<string>("")
  const [includeOffsale, setIncludeOffsale] = useState<boolean>(DefaultSearchData[categorySource]["includeOffsale"] as boolean)
  const [limitedOnly, setLimitedOnly] = useState<boolean>(DefaultSearchData[categorySource]["limitedOnly"] as boolean)
  const [sortType, setSortType] = useState<number>(0)
  const [creator, setCreator] = useState<string>("")
  const [minPrice, setMinPrice] = useState<number>(-1)
  const [maxPrice, setMaxPrice] = useState<number>(-1)

  const [alertText, _setAlertText] = useState<string>("")
  const [alertEnabled, setAlertEnabled] = useState<boolean>(false)
  const [alertIsWarning, setAlertIsWarning] = useState<boolean>(false)
  const [alertIsSuccess, setAlertIsSuccess] = useState<boolean>(false)

  const [addAssetOpen, setAddAssetOpen] = useState<boolean>(false)
  const [failedToLoadOpen, setFailedToLoadOpen] = useState<boolean>(false)

  const [showDefaultEditorTip, setShowDefaultEditorTip] = useState<boolean>(false)

  const addAssetDialogRef = useRef<HTMLDialogElement>(null)
  const addAssetInputRef = useRef<HTMLInputElement>(null)
  const failedToLoadDialogRef = useRef<HTMLDialogElement>(null)

  function alert(text: string, duration: number, isWarning: boolean, isSuccess?: boolean) {
    console.warn("Alert: ", text)
    _setAlertText(text)
    setAlertEnabled(true)
    setAlertIsWarning(isWarning)
    setAlertIsSuccess(!!isSuccess)

    clearTimeout(lastAlertTimeout)
    lastAlertTimeout = window.setTimeout(() => {
      setAlertEnabled(false)
      lastAlertTimeout = undefined
    }, duration)
  }

  function stopAlert() {
    clearTimeout(lastAlertTimeout)
    setAlertEnabled(false)
  }

  function undo() {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1)
      _setOutfitModel(outfitModelHistory[historyIndex - 1])

      setCanUndo(historyIndex - 1 > 0)
      setCanRedo(historyIndex - 1 < outfitModelHistory.length - 1)
    }
    //console.log(outfitHistory, outfitHistoryIndex)
    
  }

  function redo() {
    if (historyIndex < outfitModelHistory.length - 1) {
      setHistoryIndex(historyIndex + 1)
      _setOutfitModel(outfitModelHistory[historyIndex + 1])

      setCanUndo(historyIndex + 1 > 0)
      setCanRedo(historyIndex + 1 < outfitModelHistory.length - 1)
    }
    //console.log(outfitHistory, outfitHistoryIndex)
  }

  const setOutfitModel = useCallback((newOutfitModel: OutfitModel) => {
    window.outfitModel = newOutfitModel
    window.outfit = newOutfitModel.outfit

    //if (!auth) return
    /*const outfitBuffer = newOutfit.toBuffer()
    new Outfit().fromBuffer(outfitBuffer, auth).then((fromBufferOutfit) => {
      console.log(outfitBuffer)
      console.log(arrayBufferToBase64(outfitBuffer))
      console.log(newOutfit)
      console.log(fromBufferOutfit)
      console.log("compare them!")
    })*/

    if (outfitModelHistory.length > historyIndex + 1) {
      outfitModelHistory.splice(historyIndex + 1)
    }

    outfitModelHistory.push(newOutfitModel)
    setHistoryIndex(historyIndex + 1)
    
    _setOutfitModel(newOutfitModel)
    setCanUndo(historyIndex + 1 > 0)
    setCanRedo(historyIndex + 1 < outfitModelHistory.length - 1)
    //console.log(outfitHistory, outfitHistoryIndex)
    //console.log(newOutfit.toBuffer())
  }, [historyIndex])
  window.setOutfitModel = setOutfitModel

  const _setOutfit = useCallback((newOutfit: Outfit) => {
    const newOutfitModel = outfitModel.clone()
    newOutfitModel.outfit = newOutfit
    _setOutfitModel(newOutfitModel)
  }, [outfitModel, _setOutfitModel])

  const setOutfit = useCallback((newOutfit: Outfit) => {
    const newOutfitModel = outfitModel.clone()
    newOutfitModel.outfit = newOutfit
    setOutfitModel(newOutfitModel)
  }, [outfitModel, setOutfitModel])

  const setCurrentAnimName = useCallback((name: string, force?: boolean) => {
    if (!canSetAnimName && !force) return

    //switch to compatible animation if avatar is r6
    if (outfit.playerAvatarType === AvatarType.R6 && (name === "swim" || name === "run")) {
      name = "walk"
    } else if (outfit.playerAvatarType === AvatarType.R6 && name.startsWith("emote.")) {
      const emoteId = Number(name.split(".")[1])
      const danceName = `dance${emoteId % 3 + 1}`
      name = danceName
    }

    _setCurrentAnimName(name)
  }, [canSetAnimName, outfit.playerAvatarType])

  //(window as any).setCurrentAnimName = setCurrentAnimName

  function setCategorySource(newCategorySource: string) {
    _setCategorySource(newCategorySource)
    if (newCategorySource === "Inventory") {
      setCategoryType("Recent", newCategorySource)
      setIncludeOffsale(DefaultSearchData[newCategorySource]["includeOffsale"] as boolean)
      setLimitedOnly(DefaultSearchData[newCategorySource]["limitedOnly"] as boolean)
    } else {
      setCategoryType("All", newCategorySource)
      setIncludeOffsale(DefaultSearchData[newCategorySource]["includeOffsale"] as boolean)
      setLimitedOnly(DefaultSearchData[newCategorySource]["limitedOnly"] as boolean)
    }

    if (newCategorySource !== categorySource) {
      setCreator("")
      setSortType(0)
      setSearchKeyword(undefined)
      setTempSearchKeyword("")
      setMinPrice(-1)
      setMaxPrice(-1)
    }
  }

  const setSubCategoryType = useCallback((newSubCategoryType: string | undefined) => {
    if (newSubCategoryType === subCategoryType) {
      return
    }

    //update animation based on subcategory
    _setSubCategoryType(newSubCategoryType)
    switch (newSubCategoryType) {
      case "Idle": 
        setCurrentAnimName("idle")
        break
      case "Walk":
        setCurrentAnimName("walk")
        break
      case "Run":
        setCurrentAnimName("run")
        break
      case "Fall":
        setCurrentAnimName("fall")
        break
      case "Jump":
        setCurrentAnimName("jump")
        break
      case "Swim":
        setCurrentAnimName("swim")
        break
      case "Climb":
        setCurrentAnimName("climb")
        break
      default:
        setCurrentAnimName("idle")
        break
    }
  }, [setCurrentAnimName, subCategoryType])

  const setCategoryType = useCallback((categoryType: string, newCategorySource?: string) => {
    const realCategorySource = newCategorySource || categorySource

    _setCategoryType(categoryType)
    if (realCategorySource !== "Marketplace") {
      const firstSubCategory = Object.keys(CategoryDictionary[realCategorySource][categoryType])[0]
      setSubCategoryType(firstSubCategory)
    } else {
      setSubCategoryType(undefined)
    }
    
  }, [categorySource, setSubCategoryType])

  useEffect(() => {
    //create auth
    if (!auth) {
      const newAuth = new Authentication()

      setAuth(newAuth)
      window.saveOutfit = (a: Outfit) => {
        API.Avatar.SaveOutfit(newAuth, a)
      }
      window.getMesh = (a: string) => {
        return API.Asset.GetMesh(a, undefined)
      }
      window.getRBX = (a: string) => {
        return API.Asset.GetRBX(a, undefined)
      }
      window.renderOutfit = (outfit: Outfit) => {
        return API.Thumbnails.RenderOutfit(newAuth, outfit)
      }
      window.createLook = () => {
        return API.Looks.CreateLook(newAuth, window.outfit, "Test", "Test")
      }

      const urlParams = new URLSearchParams(window.location.search)
      const avatarHistoryId = urlParams.get("avatarHistory")
      if (avatarHistoryId) {
        setCategoryType("Avatars")
        setSubCategoryType("View Others")
      }
    }

    API.Users.GetUserInfo().then((userInfo) => {
      if (!userInfo) {
        alert("RoAvatar failed to load", 6000, false, false)
        setFailedToLoadOpen(true)
      }
    })

    //create outfit
    if (!outfit) {
      setOutfit(new Outfit())
    }

    //create marketplace data
    if (auth && !navigationMenuItems) {
      API.Catalog.GetNavigationMenuItems().then((result) => {
        if (result instanceof Response) {
          alert("Failed to load Marketplace", Infinity, false)
        } else {
          result.categories.push({
            taxonomy: "avatarTab",
            name: "Avatars",
            category: "avatarTab",
            categoryId: -1,
            subcategories: [],
            assetTypeIds: [],
            bundleTypeIds: [],
            isSearchable: true,
            orderIndex: 0,
          })
          setNavigationMenuItems(result)

          const marketplaceSource: {[k in string]: {[k in string]: SpecialInfo}} = {}

          //move hair to accessories
          if (!FLAGS.HAIR_IS_BODYPART) {
            //find body category
            let bodyCategory = undefined
            for (const category of result.categories) {
              if (category.category === "Body") { //.category is always english, only .name is translated
                bodyCategory = category
              }
            }

            if (bodyCategory) {
              //find hair subcategory
              let hairSubcategory = undefined
              for (const subcategory of bodyCategory.subcategories) {
                if (subcategory.subcategory === "HairAccessories") {
                  hairSubcategory = subcategory
                }
              }

              if (hairSubcategory) {
                //find accessories subcategory and move hair to there
                for (const category of result.categories) {
                  if (category.category === "Accessories") {
                    category.subcategories.unshift(hairSubcategory)
                    
                    const hairIndex = bodyCategory.subcategories.indexOf(hairSubcategory)
                    if (hairIndex >= 0) {
                      bodyCategory.subcategories.splice(hairIndex, 1)
                    }
                  }
                }
              }
            }
          }

          //remove redundant "Accessory" from names of subcategories in Accessories
          //find accessories subcategory and move hair to there
          for (const category of result.categories) {
            if (category.category === "Accessories") {
              for (const subcategory of category.subcategories) {
                if (subcategory.name.endsWith(" Accessory")) {
                  subcategory.name = subcategory.name.replace(" Accessory","")
                }
              }
            }
          }

          //set name -> category map
          for (const category of result.categories) {
            nameToCategory.set(category.name, category.category)

            for (const subcategory of category.subcategories) {
              nameToCategory.set(subcategory.name, subcategory.subcategory || subcategory.name)
            }
          }

          for (const category of result.categories) {
            //flip order so classic clothing is first
            if (category.category === "Clothing") {
              category.subcategories = category.subcategories.reverse()
            }

            //create category data in sorts.ts
            const categoryData: {[k in string]: SpecialInfo} = {}
            for (const subCategory of category.subcategories) {
              categoryData[subCategory.name] = new SpecialInfo("Marketplace")
            }
            marketplaceSource[category.name] = categoryData
          }

          CategoryDictionary.Marketplace = marketplaceSource
        }
      })
    }
  }, [auth, outfit, setOutfit, navigationMenuItems, setCategoryType, setSubCategoryType])

  //update searchData to match selected filters
  useEffect(() => {
    let marketplaceCategoryData: NavigationMenuItems["categories"][0] | undefined = undefined
    let marketplaceSubcategoryData: NavigationMenuItems["categories"][0]["subcategories"][0] | undefined = undefined

    //get appropriate categorydata and subcategorydata based on selection
    if (categorySource === "Marketplace" && navigationMenuItems) {
      for (const category of navigationMenuItems.categories) {
        if (category.name === categoryType) {
          marketplaceCategoryData = category

          for (const subCategory of category.subcategories) {
            if (subCategory.name === subCategoryType) {
              marketplaceSubcategoryData = subCategory
              break
            }
          }
          break
        }
      }
    }

    //get taxonomy
    let taxonomy = ""
    if (marketplaceCategoryData) {
      taxonomy = marketplaceCategoryData.taxonomy
    }
    if (marketplaceSubcategoryData) {
      taxonomy = marketplaceSubcategoryData.taxonomy
    }

    //create search data
    const newSearchData: Search_Payload = {
      taxonomy: taxonomy,
      salesTypeFilter: limitedOnly ? 2 : 1,
      keyword: searchKeyword,
      includeNotForSale: includeOffsale,
    }

    if (sortType) {
      newSearchData.sortType = sortType
    }

    if (creator.length > 0) {
      newSearchData.creatorName = creator
    }

    if (minPrice > -1) {
      newSearchData.minPrice = minPrice
    }

    if (maxPrice > -1) {
      newSearchData.maxPrice = maxPrice
    }

    //this makes the All category more personalized but only works if there are no filters
    if (categoryType === "All" && !searchKeyword && !limitedOnly && !includeOffsale && !sortType && creator.length === 0 && minPrice < 0 && maxPrice < 0) {
      newSearchData.categoryFilter = 6
    }

    setSearchData(newSearchData)
  }, [navigationMenuItems, categorySource, categoryType, subCategoryType, searchKeyword, includeOffsale, limitedOnly, sortType, creator, minPrice, maxPrice])

  const taxonomy = searchData.taxonomy

  //get storage
  useEffect(() => {
    (chrome || browser).storage.local.get("hasSeenSettingsTip2").then((result) => {
      if (!result["hasSeenSettingsTip2"]) {
        setShowDefaultEditorTip(true)
      }
    })
  })

  return (
    <AlertContext value={alert}>
      <AuthContext value={auth}>
        <OutfitContext value={outfit}>
          <OutfitFuncContext value={{setOutfit, _setOutfit, setAnimName: setCurrentAnimName, animName: currentAnimName, setCanSetAnimName, animLock, setAnimLock, outfitModel, setOutfitModel, _setOutfitModel, currentRig}}>
            <div className='main'>
              <VersionPopup/>
              <div id="alert" className={`errorAlert${alertEnabled ? " alertOn":""}${alertIsWarning ? " warningAlert" : ""}${alertIsSuccess ? " successAlert" : ""}`} onMouseEnter={stopAlert}>
                {alertText}
              </div>

              <dialog style={failedToLoadOpen ? {opacity: 1} : {display: "none", opacity: 0}} ref={failedToLoadDialogRef} onCancel={() => {setFailedToLoadOpen(false)}}>
                <span className="dialog-title roboto-700">RoAvatar may have failed to load...</span>
                <div className="dialog-line"></div>
                <span className="dialog-text dialog-text-margin roboto-400">
                  Try logging into Roblox if you haven't already.
                  <br></br>
                  If you are on Firefox make sure the extension has the permissions it needs in Firefox extension settings.
                  <br></br>
                  <br></br>
                  If this happens *every* time you load in RoAvatar even while logged in
                  <br></br>
                  please file a bug report on GitHub: <a style={{color: "var(--font-color)"}} target="_blank" href="https://github.com/steinann/RoAvatar/issues">github.com/steinann/RoAvatar/issues</a> or the Discord: <a style={{color: "var(--font-color)"}} target="_blank" href="https://discord.gg/rpGUBdHUWV">discord.gg/rpGUBdHUWV</a>.
                  <br></br>
                  <br></br>
                  In the meanwhile you can try opening the editor in <a style={{color: "var(--font-color)"}} target="_blank" href={(chrome || browser).runtime.getURL(`/index.html` + window.location.search)}>standalone mode</a> or the unfinished <a style={{color: "var(--font-color)"}} target="_blank" href="https://www.roblox.com/roavatar-embed-beta">embed mode</a>.
                </span>
                <div className="dialog-line"></div>
                <div className="dialog-actions">
                  <RadialButton className="dialog-cancel roboto-600" onClick={() => {
                    setFailedToLoadOpen(false)
                  }}>Close</RadialButton>
                </div>
              </dialog>

              <dialog style={addAssetOpen ? {opacity: 1} : {display: "none", opacity: 0}} ref={addAssetDialogRef} onCancel={() => {setAddAssetOpen(false)}}>
                <span className="dialog-title roboto-700">Add Item</span>
                <div className="dialog-line"></div>
                <span className="dialog-text dialog-text-margin roboto-400">Paste in the URL for an item to add to the character</span>
                <input ref={addAssetInputRef} className="dialog-text-input roboto-400" placeholder="Item URL"></input>
                <div className="dialog-line"></div>
                <div className="dialog-actions">
                  <RadialButton className="dialog-cancel roboto-600" onClick={() => {
                    setAddAssetOpen(false)
                  }}>Cancel</RadialButton>
                  <RadialButton className="dialog-confirm roboto-600" onClick={() => {
                    setAddAssetOpen(false)

                    const idValue = addAssetInputRef.current?.value || ""
                    const ids = idValue.match(/^\d+|\d+\b|\d+(?=\w)/g)
                    let id = null
                    if (ids) {
                      id = Number(ids[0])
                    }

                    let isBundle = false
                    if (addAssetInputRef.current?.value.includes("/bundles/")) {
                      isBundle = true
                    }

                    if (id && !isNaN(id) && id > 0 && auth) {
                      const newOutfit = outfit.clone()
                      if (!isBundle) {
                        newOutfit.addAssetId(id, auth).then((success) => {
                          if (success) {
                            if (addAssetInputRef.current) {
                              addAssetInputRef.current.value = ""
                            }

                            setOutfit(newOutfit)

                            for (const asset of newOutfit.assets) {
                              if (asset.id === id && asset.assetType.name === "EmoteAnimation") {
                                setCurrentAnimName(`emote.${id}`)
                              } else if (asset.id === id && asset.assetType.name === "AvatarBackground") {
                                outfitModel.background = asset
                                setOutfitModel(outfitModel)
                              }
                            }
                          } else {
                            alert(`Failed to add asset with id ${id}`, 3000, false)
                          }
                        })
                      } else {
                        newOutfit.addBundleId(id).then((success) => {
                          if (success) {
                            if (addAssetInputRef.current) {
                              addAssetInputRef.current.value = ""
                            }

                            setOutfit(newOutfit)
                          } else {
                            alert(`Failed to add bundle with id ${id}`, 3000, false)
                          }
                        })
                      }
                    }
                  }}>Add</RadialButton>
                </div>
              </dialog>

              <RecoveryOutfit/>

              {/*LEFT SIDE*/}
              <div className='main-left division-down'>
                {/*header*/}
                <div className='main-left-top'>
                  <img className='header-icon' src="../assets/icons/64x64.png"></img>
                  <span className='editor-header roboto-600'>RoAvatar</span>
                </div>

                {/*avatar preview*/}
                <AvatarPreview setSaveAlwaysOn={setSaveAlwaysOn} setOutfit={setOutfit} animName={currentAnimName} setCurrentRig={setCurrentRig}>
                  <AvatarAdjustment/>
                  {(categorySource === "Marketplace" &&
                  nameToCategory.get(categoryType) === "AvatarAnimations" &&
                  nameToCategory.get(subCategoryType || "") !== "EmoteAnimations") ||
                  (categorySource === "Favorites" && categoryType === "Avatars" &&
                  (subCategoryType === "All" || subCategoryType === "Animation Packs")) ?
                  <AnimationPicker/> : null}
                </AvatarPreview>

                {/*save and undo*/}
                <div className="save-and-history">
                  <SaveButton forceOn={saveAlwaysOn} historyIndex={historyIndex} historyLength={outfitModelHistory.length}/>
                  <BuyItemsButton/>
                  <UndoRedo undo={undo} redo={redo} canUndo={canUndo} canRedo={canRedo}/>
                </div>

                {/*worn items list*/}
                <div className='worn-items dark-scrollbar'>
                  {outfitModel.background ? 
                    <ItemCard key={outfitModel.background._uuid} auth={auth} className='worn-list-item' isWorn={false} forceIsWorn={true} showViewButton={true} includeName={false} itemInfo={new ItemInfo("Asset", "AvatarBackground", outfitModel.background.id, outfitModel.background.name)} onClick={() => {
                      const newOutfitModel = outfitModel.clone()
                      newOutfitModel.background = undefined
                      setOutfitModel(newOutfitModel)
                    }}/>
                  : null}
                  {outfit.assets.map(asset => {
                    const itemInfo = new ItemInfo("Asset", asset.assetType.name, asset.id, asset.name, asset.supportsHeadShapes)
                    itemInfo.headShape = asset.meta?.headShape

                    const showIfUnowned = CONFIG.UNWORN_STYLE_IN_WORN_ITEM_LIST

                    return <ItemCard key={itemInfo.headShape ? asset._uuid + itemInfo.headShape : asset._uuid} auth={auth} className='worn-list-item' showIfUnowned={showIfUnowned} showViewButton={true} includeName={false} itemInfo={itemInfo} onClick={() => {
                      const newOutfit = outfit.clone()
                      newOutfit.removeAsset(asset.id)
                      setOutfit(newOutfit)
                    }}/>
                  })}
                  {outfit.assets.length > 0 ? <div className='worn-item-vertical-line'></div> : null}
                  <ItemCard auth={auth} forceImage='../assets/newnewoutfit.png' imageAffectedByTheme={true} className='worn-list-item' buttonClassName='item-template-button' showViewButton={false} includeName={false} itemInfo={new ItemInfo("None", "", -1, "Add Asset")} onClick={() => {
                    setAddAssetOpen(true)
                  }}></ItemCard>
                </div>

                <WornItemCounters/>

                {/*extra buttons*/}
                <div className='main-left-top'>
                  <SettingsButton/>
                  <Tip className="settings-tip" active={showDefaultEditorTip} text={"You can change settings here, such as enabling autosave or higher graphics"} setActive={(shouldActive: boolean) => {
                    (chrome || browser).storage.local.set({"hasSeenSettingsTip2": !shouldActive}).then(() => {
                      setShowDefaultEditorTip(shouldActive);
                    })
                  }}/>
                  <CaptureButton/>
                  <ShareButton/>
                  <TryInGameButton/>
                  <InfoButton/>
                  <PluginButton/>
                  <DiscordButton/>
                </div>
              </div>

              {/*RIGHT SIDE*/}
              <div className='main-right division-down'>
                {/*category source (inventory/marketplace/favorites)*/}
                <div className="right-top">
                  <BarCategory className="" source={CategoryDictionary} currentCategory={categorySource} setCurrentCategory={setCategorySource}/>
                  <SearchFilter categorySource={categorySource} minPrice={minPrice} setMinPrice={setMinPrice} maxPrice={maxPrice} setMaxPrice={setMaxPrice} creator={creator} setCreator={setCreator} sortType={sortType} setSortType={setSortType} limitedOnly={limitedOnly} setLimitedOnly={setLimitedOnly} searchKeyword={searchKeyword} tempSearchKeyword={tempSearchKeyword} setSearchKeyword={setSearchKeyword} setTempSearchKeyword={setTempSearchKeyword} includeOffsale={includeOffsale} setIncludeOffsale={setIncludeOffsale}/>
                </div>
                {/*category picker*/}
                <BarCategory className='width-fill-available' source={CategoryDictionary[categorySource]} currentCategory={categoryType} setCurrentCategory={setCategoryType}/>

                {/*subcategorycategory picker*/}
                <BarCategory className='width-fill-available' source={CategoryDictionary[categorySource][categoryType]} currentCategory={subCategoryType} setCurrentCategory={setSubCategoryType}/>
                {/*old subcategory picker Unused <SubCategory currentCategory={categoryType} currentSubCategory={subCategoryType} setSubCategory={setSubCategoryType}/>*/}
                {/*appropriate category element for inventory*/
                subCategoryType && !(CategoryDictionary[categorySource][categoryType][subCategoryType] instanceof SortDivision) ? <>
                  {CategoryDictionary[categorySource][categoryType][subCategoryType] instanceof SortInfo ?
                  (<ItemCategory key={`${categorySource}-${categoryType}-${subCategoryType}`} categorySource={categorySource} searchData={searchData} categoryType={categoryType} subCategoryType={subCategoryType} setOutfit={setOutfit} animName={currentAnimName} setAnimName={setCurrentAnimName}>

                  </ItemCategory>)
                  :
                  <SpecialCategory searchData={searchData} specialInfo={CategoryDictionary[categorySource][categoryType][subCategoryType]} categoryType={categoryType} setOutfit={setOutfit} animName={currentAnimName} setAnimName={setCurrentAnimName} _setOutfit={_setOutfit}/>
                  }
                </> : null}
                {/*Marketplace category element*/
                categorySource === "Marketplace" && taxonomy.length > 0 ? <>
                  <MarketplaceCategory searchData={searchData} animName={currentAnimName} setAnimName={setCurrentAnimName}/>
                </> : null}
              </div>
            </div>
            <Tooltip id="itemcard-edit"/>
            <Tooltip id="itemcard-bundledetails"/>
          </OutfitFuncContext>
        </OutfitContext>
      </AuthContext>
    </AlertContext>
  )
}

declare global {
    interface Window {
        outfitModel: OutfitModel;
        outfit: Outfit;
        setOutfitModel: (a: OutfitModel) => void;
        arrayBufferToBase64: (a: ArrayBuffer) => string;
        base64ToArrayBuffer: (a: string) => ArrayBuffer;
        saveOutfit: (a: Outfit) => void;
        getMesh: (a: string) => void;
        getRBX: (a: string) => void;
        renderOutfit: (outfit: Outfit) => Promise<string | undefined>;
        createLook: typeof API.Looks.CreateLook;
        exportScene: typeof RBXRenderer.exportScene;
        RBXRenderer: typeof RBXRenderer;
        ROAVATAR_API: typeof ROAVATAR_API;
    }
}

window.arrayBufferToBase64 = arrayBufferToBase64
window.base64ToArrayBuffer = base64ToArrayBuffer
window.exportScene = RBXRenderer.exportScene
window.RBXRenderer = RBXRenderer
window.ROAVATAR_API = ROAVATAR_API

export default App
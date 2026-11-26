const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas"

/** Keyless light basemap with a separate label layer, so markers sit between the two. */
export const BASE_TILES = `${ESRI}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`
export const LABEL_TILES = `${ESRI}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`
export const ATTRIBUTION = "Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors"

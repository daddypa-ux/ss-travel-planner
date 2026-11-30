import { DESTINATIONS } from "../data/destinations.js";

const WORLD_VIEW = { center: [18, 0], zoom: 2 };
const CITY_CENTERS = [
  ["JP", /^(오사카|osaka|大阪)$/i, [34.69, 135.5]],
  ["JP", /^(교토|kyoto|京都)$/i, [35.01, 135.77]],
  ["JP", /^(도쿄|동경|tokyo|東京)$/i, [35.68, 139.76]],
  ["JP", /^(후쿠오카|fukuoka|福岡|하카타|hakata|博多)$/i, [33.59, 130.41]],
  ["JP", /^(삿포로|sapporo|札幌)$/i, [43.06, 141.35]],
  ["JP", /^(나고야|nagoya|名古屋)$/i, [35.17, 136.91]],
  ["JP", /^(오키나와|나하|okinawa|naha|沖縄|那覇)$/i, [26.22, 127.68]],
  ["JP", /^(히로시마|hiroshima|広島)$/i, [34.39, 132.46]],
  ["VN", /^(다낭|da nang|đà nẵng)$/i, [16.068, 108.219]],
  ["VN", /^(하노이|hanoi|ha noi|hà nội)$/i, [21.028, 105.854]],
  ["VN", /^(호찌민|호치민|사이공|ho chi minh(?: city)?|sài gòn|hồ chí minh)$/i, [10.776, 106.7]],
  ["VN", /^(호이안|hoi an|hội an)$/i, [15.88, 108.329]],
  ["VN", /^(나트랑|냐짱|nha trang)$/i, [12.246, 109.196]],
  ["VN", /^(푸꾸옥|phu quoc|phú quốc)$/i, [10.228, 103.958]],
  ["TH", /^(방콕|bangkok|กรุงเทพมหานคร)$/i, [13.756, 100.502]],
  ["TH", /^(치앙마이|chiang mai|เชียงใหม่)$/i, [18.789, 98.985]],
  ["TH", /^(푸껫|푸켓|phuket|ภูเก็ต)$/i, [7.886, 98.392]],
  ["KR", /^(서울|seoul)$/i, [37.566, 126.978]],
  ["KR", /^(부산|busan)$/i, [35.179, 129.075]],
  ["KR", /^(제주|jeju)$/i, [33.499, 126.531]],
  ["TW", /^(타이베이|타이페이|taipei|台北|臺北)$/i, [25.04, 121.56]],
  ["SG", /^(싱가포르|singapore)$/i, [1.29, 103.85]],
  ["HK", /^(홍콩|hong kong|香港)$/i, [22.319, 114.17]],
  ["MY", /^(쿠알라룸푸르|kuala lumpur)$/i, [3.14, 101.69]],
  ["ID", /^(발리|bali|denpasar|덴파사르)$/i, [-8.65, 115.22]],
  ["PH", /^(마닐라|manila)$/i, [14.60, 120.98]],
  ["PH", /^(세부|cebu)$/i, [10.31, 123.89]],
  ["FR", /^(파리|paris)$/i, [48.857, 2.352]],
  ["GB", /^(런던|london)$/i, [51.507, -0.128]],
  ["ES", /^(바르셀로나|barcelona)$/i, [41.388, 2.17]],
  ["IT", /^(로마|rome|roma)$/i, [41.903, 12.496]],
  ["US", /^(뉴욕|new york(?: city)?|nyc)$/i, [40.713, -74.007]],
  ["AU", /^(시드니|sydney)$/i, [-33.869, 151.209]],
];

function findCity(destination) {
  const city = destination.split(/[·・,、&/→]/, 1)[0].trim();
  return CITY_CENTERS.find(([, name]) => name.test(city));
}

export function countryForDestination(destination) {
  if (/^(일본|japan|日本)$/i.test(destination.trim())) return "JP";
  return findCity(destination)?.[0] || "";
}

function decimal(value) {
  if (typeof value === "number") return value;
  if (
    typeof value === "string" &&
    /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())
  ) {
    return Number(value);
  }
  return NaN;
}

export function normalizeCoordinates(latitude, longitude) {
  const lat = decimal(latitude);
  const lng = decimal(longitude);
  if (
    !Number.isFinite(lat) || Math.abs(lat) > 90 ||
    !Number.isFinite(lng) || Math.abs(lng) > 180
  ) {
    return null;
  }
  return { lat, lng };
}

export function parseCoordinates(input) {
  const parts = input.split(/[,，]/);
  return parts.length === 2 ? normalizeCoordinates(...parts) : null;
}

export function mapViewFor(destination, pin, country = "") {
  if (pin) return { center: [pin.lat, pin.lng], zoom: 15 };
  const city = findCity(destination);
  if (city && (!country || country === city[0])) return { center: city[2], zoom: 12 };
  const region = DESTINATIONS[country || countryForDestination(destination)];
  return region ? { center: region.slice(0, 2), zoom: region[2] } : WORLD_VIEW;
}

export function placeQuery(...parts) {
  const names = new Map();
  for (const part of parts) {
    const value = part?.trim();
    if (value) names.set(value.toLowerCase(), value);
  }
  return [...names.values()].join(", ");
}

function encodedPlace(value, maxLength) {
  // Maps URLs limit the entire URL to 2,048 characters.
  let result = "";
  for (const letter of value) {
    const encoded = new URLSearchParams({ q: letter }).toString().slice(2);
    if (result.length + encoded.length > maxLength) break;
    result += encoded;
  }
  return result;
}

export function googleMapsSearch(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodedPlace(query, 1900)}`;
}

export function googleMapsDirections(origin, destination) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodedPlace(origin, 975)}&destination=${encodedPlace(destination, 975)}`;
}

// Vector map labels follow the app language and fall back to the local name.
export function mapLabelField(language) {
  return ["coalesce", ["get", `name:${language}`], ["get", "name"]];
}

export function localizeMapStyle(style, language) {
  const labelLayers = [];
  const layers = (style?.layers || []).map((layer) => {
    const field = layer.layout?.["text-field"];
    if (layer.type !== "symbol" || !field || !/name/.test(JSON.stringify(field))) return layer;
    labelLayers.push(layer.id);
    return { ...layer, layout: { ...layer.layout, "text-field": mapLabelField(language) } };
  });
  return { style: { ...style, layers }, labelLayers };
}

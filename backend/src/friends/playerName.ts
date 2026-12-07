// Banderas de Unicode formadas por dos indicadores regionales, sin EU ni UN.
// https://www.unicode.org/Public/emoji/16.0/emoji-sequences.txt
const COUNTRY_CODES = new Set(`
AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA
BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW
BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CQ CR CU
CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER
ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM
GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE
IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC
MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW
MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE
PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV
SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV
TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK
YE YT ZA ZM ZW
`.trim().split(/\s+/));

export const USERNAME = { min: 3, max: 12, maxInput: 15 }; // Una bandera ocupa 4 unidades UTF-16.

export function validUsername(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  const flag = /[\u{1F1E6}-\u{1F1FF}]{2}/u.exec(name);
  const text = flag ? name.slice(0, flag.index) + name.slice(flag.index + flag[0].length) : name;
  const length = text.length + Number(!!flag);
  if (length < USERNAME.min || length > USERNAME.max || !/^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ _-]+$/.test(text)) return null;
  if (flag) {
    const code = String.fromCharCode(...Array.from(flag[0], (letter) => letter.codePointAt(0)! - 0x1F1E6 + 65));
    if (!COUNTRY_CODES.has(code)) return null;
  }
  return name;
}

export function parseFriendCode(raw: unknown): { name: string; tag: string } | null {
  if (typeof raw !== 'string') return null;
  const match = /^([^#]+)#\s*(\d{3,9})\s*$/.exec(raw);
  if (!match) return null;
  const name = validUsername(match[1]);
  return name ? { name, tag: match[2] } : null;
}

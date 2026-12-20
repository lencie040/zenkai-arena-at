// 天鳥界の味方。元の能力値は base に保持し、戦闘時はアリーナの能力値に換算する。
window.CHARS = [
  {
    "id": "at0001",
    "name": "ちいさな姫 フルリーア",
    "reading": "ちいさなひめ ふるりーあ",
    "cost": 4.5,
    "rank": "SS",
    "rar": 5,
    "tribe": "天鳥界",
    "galaxy": "ハニョ銀河",
    "system": "ハニョ星系",
    "planet": "ハニョ星",
    "faction": "フルリーア国",
    "elements": [
      "氷",
      "飛"
    ],
    "el": "水",
    "type": "遠距離",
    "range": "遠",
    "normal": "氷のつぶてを放つ",
    "base": {
      "体力": 45,
      "攻撃力": 35,
      "防御力": 29,
      "コミュ力": 44,
      "素早さ": 107,
      "知能": 37
    },
    "s1": {
      "name": "ふえぇぇぇ",
      "desc": "前方20mへ威力30の弾幕を放ち、後方へ9mジャンプ",
      "ct": 6
    },
    "ps": {
      "name": "はわわ...",
      "desc": "攻撃ヒット時、自身のHPを即座に30回復"
    },
    "sp": {
      "name": "なのです！",
      "desc": "専用武器「なにするのです！？」を1つ手にいれる"
    },
    "weapon": {
      "name": "なにするのです！？",
      "desc": "移動速度1.7倍と復活予約(30%)を付与するフィールドを展開する"
    },
    "sprite": "img/at/0001.png",
    "portrait": "img/at/0001.png"
  },
  {
    "id": "at0002",
    "name": "翠晶覚醒 ばぼちゃん",
    "reading": "すいしょうかくせい ばぼちゃん",
    "cost": 4.0,
    "rank": "S",
    "rar": 4,
    "tribe": "天鳥界",
    "galaxy": "ハニョ銀河",
    "system": "クロネ星系",
    "planet": "クロネ星",
    "faction": "バボ国",
    "elements": [
      "電",
      "草"
    ],
    "el": "光",
    "type": "遠距離",
    "range": "中",
    "normal": "電撃弾を放つ",
    "base": {
      "体力": 125,
      "攻撃力": 80,
      "防御力": 125,
      "コミュ力": 100,
      "素早さ": 50,
      "知能": 120
    },
    "s1": {
      "name": "301",
      "desc": "威力50の雷を前方10mに2秒間放つ。自身は2秒間硬直する。",
      "ct": 8
    },
    "ps": {
      "name": "ネメシス",
      "desc": "アクティブスキル発動時、30%の確率でもう一回発動する"
    },
    "sp": {
      "name": "ホライゾン",
      "desc": "前方4m(扇形-横幅3m)の相手を2秒スタンさせる"
    },
    "weapon": null,
    "sprite": "img/at/0002.png",
    "portrait": "img/at/0002.png"
  }
].map(c => ({
  ...c,
  rankImage: `img/at/${c.rank}.png`,
  total: Object.values(c.base).reduce((sum, value) => sum + value, 0),
  hp: 800 + 18 * c.base.体力,
  atk: 400 + 4 * c.base.攻撃力,
  def: 200 + 4 * c.base.防御力,
  spd: Math.min(5, Math.round(c.base.素早さ / 21)),
  s2: { name:'', desc:'', ct:1 }
}));

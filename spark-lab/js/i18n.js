/* Spark Lab — languages. The interface is in 20 languages; each one lives in js/lang/<code>.js and is loaded only when chosen.
 * Lessons and the parts guide are written in English and can be translated in the browser (or through Google Translate).
 * More languages are offered through Google Translate, after a warning.
 */
(function () {
  'use strict';
  const SL = window.SL;
  SL.I18N = { en: {} };
  SL.LANGS = [['en', 'English'], ['de', 'Deutsch'], ['tr', 'Türkçe'], ['es', 'Español'], ['fr', 'Français'], ['it', 'Italiano'], ['pt', 'Português'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['ru', 'Русский'],
    ['uk', 'Українська'], ['ar', 'العربية'], ['fa', 'فارسی'], ['hi', 'हिन्दी'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어'], ['id', 'Bahasa Indonesia'], ['vi', 'Tiếng Việt'], ['sv', 'Svenska']];
  const RTL = { ar: 1, fa: 1 };
  // a language file calls SL.addLang('de', `key=text` lines)
  SL.addLang = function (code, text) {
    const d = { _rtl: !!RTL[code] };
    for (const line of text.split('\n')) { const i = line.indexOf('='); if (i > 0) d[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    SL.I18N[code] = d;
  };
  const loading = {};
  SL.loadLang = function (code) {
    if (SL.I18N[code]) return Promise.resolve();
    if (!SL.LANGS.some(l => l[0] === code)) return Promise.reject(new Error('unknown language'));
    return loading[code] || (loading[code] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/lang/' + code + '.js?v=' + (SL.LANG_V || 1);
      s.onload = () => SL.I18N[code] ? res() : rej(new Error('empty'));
      s.onerror = () => { delete loading[code]; rej(new Error('load')); };
      document.head.appendChild(s);
    }));
  };
  SL.MORE_LANGS = [
  ['af','Afrikaans'],['sq','Shqip'],['am','አማርኛ'],['hy','Հայերեն'],['az','Azərbaycanca'],['eu','Euskara'],['be','Беларуская'],['bn','বাংলা'],['bs','Bosanski'],['bg','Български'],
  ['ca','Català'],['ceb','Cebuano'],['ny','Chichewa'],['hr','Hrvatski'],['cs','Čeština'],['da','Dansk'],['eo','Esperanto'],['et','Eesti'],['tl','Filipino'],['fi','Suomi'],
  ['gl','Galego'],['ka','ქართული'],['el','Ελληνικά'],['gu','ગુજરાતી'],['ht','Kreyòl ayisyen'],['ha','Hausa'],['haw','ʻŌlelo Hawaiʻi'],['iw','עברית'],['hmn','Hmoob'],['hu','Magyar'],
  ['is','Íslenska'],['ig','Igbo'],['ga','Gaeilge'],['jw','Basa Jawa'],['kn','ಕನ್ನಡ'],['kk','Қазақша'],['km','ខ្មែរ'],['rw','Kinyarwanda'],['ku','Kurdî'],['ky','Кыргызча'],
  ['lo','ລາວ'],['la','Latina'],['lv','Latviešu'],['lt','Lietuvių'],['lb','Lëtzebuergesch'],['mk','Македонски'],['mg','Malagasy'],['ms','Bahasa Melayu'],['ml','മലയാളം'],['mt','Malti'],
  ['mi','Māori'],['mr','मराठी'],['mn','Монгол'],['my','မြန်မာ'],['ne','नेपाली'],['no','Norsk'],['or','ଓଡ଼ିଆ'],['ps','پښتو'],['pa','ਪੰਜਾਬੀ'],['ro','Română'],
  ['sm','Gagana Samoa'],['gd','Gàidhlig'],['sr','Српски'],['st','Sesotho'],['sn','Shona'],['sd','سنڌي'],['si','සිංහල'],['sk','Slovenčina'],['sl','Slovenščina'],['so','Soomaali'],
  ['su','Basa Sunda'],['sw','Kiswahili'],['tg','Тоҷикӣ'],['ta','தமிழ்'],['tt','Татар'],['te','తెలుగు'],['th','ไทย'],['tk','Türkmençe'],['ur','اردو'],['ug','ئۇيغۇرچە'],
  ['uz','Oʻzbekcha'],['cy','Cymraeg'],['xh','isiXhosa'],['yi','ייִדיש'],['yo','Yorùbá'],['zu','isiZulu'],['zh-TW','中文（繁體）']
];
})();

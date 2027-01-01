// 日本語と英語の切り替え。画面の文は data-t、値の入る文は TL.t('キー', 値…)
self.TL = self.TL || {};
(function (TL) {
  const T = {
    app: ['旅路ムービー', 'Journey Movie'],
    lead: ['Googleマップのタイムラインから、1年の移動を15秒か30秒の動画にします。', 'Turn a year of your Google Maps Timeline into a 15 or 30 second video.'],
    demoh: ['こんな動画が作れます', 'Make a video like this'], demoa: ['架空のデータで作った動画の例', 'Example video made with made-up data'],
    demop: ['1年のふりかえりに。できた動画は保存して、InstagramやXに投稿できます。', 'Look back on your year. Save the video, then post it to Instagram or X.'],
    demon: ['架空のデータで作った15秒の例です。', 'A 15 second example made with made-up data.'],
    h1: ['ファイルを選ぶ', 'Choose your files'], h2: ['移動を確かめる', 'Check your trips'], h3: ['仕上げる', 'Finish'],
    drop1: ['タイムラインとフライトの記録を選ぶ', 'Choose Timeline and flight files'],
    drop2: ['タイムラインはJSON、フライトはCSVかKML。まとめて選べます', 'Timeline as JSON, flights as CSV or KML. You can pick them all at once'],
    safe: ['選んだファイルは端末の外に送られません。計算も動画づくりも、このブラウザの中だけで行います。', 'Your files never leave your device. All the work, including making the video, happens in this browser.'],
    sample: ['架空のデータで試す', 'Try it with made-up data'],
    how: ['ファイルの用意のしかた', 'How to get the files'],
    ios: ['Googleマップを開き、右上のアイコン →「設定」→「個人的なコンテンツ」→「タイムラインのデータをエクスポート」', 'Open Google Maps, tap your picture, then Settings > Personal content > Export Timeline data'],
    and: ['端末の「設定」→「位置情報」→「位置情報サービス」→「タイムライン」→「タイムラインをエクスポート」', 'Open your phone’s Settings, then Location > Location services > Timeline > Export Timeline data'],
    flq: ['フライト（なくても作れます）', 'Flights (optional)'],
    fla: ['Flightradar24 の便の履歴ページから CSV か KML を保存。無い便は、タイムラインから見つけて推定の経路で描きます', 'Save CSV or KML from the flight’s history page on Flightradar24. Flights without a file are found in your Timeline and drawn along an estimated route'],
    menu: ['メニューの名前は、アプリの版によって少し違うことがあります。', 'Menu names can differ slightly between app versions.'],
    year: ['期間', 'Period'], custom: ['日付で指定', 'Choose dates'], d0: ['開始日', 'Start date'], d1: ['終了日', 'End date'],
    e_order: ['終了日は開始日と同じか、後の日付にしてください。', 'The end date must be the same as or after the start date.'], e_range: [(a, b) => a === b ? `${a}年の日付を入れてください。` : `${a}年から${b}年までの日付を入れてください。`, (a, b) => a === b ? `Enter dates in ${a}.` : `Enter dates from ${a} to ${b}.`], e_none: ['この期間には記録がありません。', 'There are no records in this period.'], yearv: [y => y + '年', y => String(y)],
    datev: [(y, m, d) => (y ? y + '年' : '') + (m + 1) + '月' + (d ? d + '日' : ''), (y, m, d) => [d, 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m], y].filter(Boolean).join(' ')],
    tospan: [(a, b) => a + '〜' + b, (a, b) => a + ' – ' + b], titlep: [p => p + 'の旅路', p => 'My journey, ' + p],
    fix: ['飛行機と新幹線を直す', 'Correct flights and Shinkansen rides'], count: [n => `（${n}件）`, n => `(${n})`],
    fixnote: ['位置の記録からの推定です。短い乗り継ぎは1本に数えることがあります。「分ける」で乗り継ぎにできます。', 'These are estimates from your location history. Two rides with a short change may be counted as one. Use Split to separate them.'],
    addh: ['抜けている便を足す', 'Add a missing trip'], add: ['足す', 'Add'], dep: ['出発の日時', 'Departure date and time'], kind: ['種類', 'Type'],
    rail: ['新幹線', 'Shinkansen'], plane: ['飛行機', 'Flight'], from: ['乗った駅', 'From station'], to: ['降りた駅', 'To station'],
    af: ['出発空港の3文字コード', 'Departure airport code'], at: ['到着空港の3文字コード', 'Arrival airport code'], afp: ['出発 HND', 'From, e.g. HND'], atp: ['到着 CTS', 'To, e.g. CTS'],
    blur: ['よくいる場所をぼかす', 'Blur places where you spend time'],
    blurnote: ['長くいた場所のまわりの動きを、近くの主要な駅や街の中心にまとめます。自宅や職場が地図から分からないようにするためです。', 'Movement around places where you stayed for long is gathered into the nearest main station or city centre, so the map does not give away your home or workplace.'],
    around: [n => n + '周辺', n => 'Around ' + n], near: [(a, o) => `緯度${a}、経度${o}付近`, (a, o) => `Near ${a}, ${o}`],
    days: [n => `のべ${n}日`, n => `${n} days in total`], hours: [n => `${n}時間`, n => `${n} hours`], nobase: ['長くいた場所は見つかりませんでした。', 'No long stays were found.'],
    shape: ['形', 'Shape'], reel: ['リール 9:16', 'Reel 9:16'], square: ['正方形 1:1', 'Square 1:1'], len: ['長さ', 'Length'], s15: ['15秒', '15 seconds'], s30: ['30秒', '30 seconds'],
    unit: ['距離の単位', 'Distance unit'], ukm: ['キロメートル', 'Kilometres'], umi: ['マイル', 'Miles'], title: ['見出し', 'Title'], titlev: [y => y + '年の旅路', y => `My ${y} journey`],
    make: ['動画を作る', 'Make the video'], stop: ['やめる', 'Cancel'], save: ['保存する', 'Save'], post: ['SNSに投稿', 'Post it'], sharev: ['アプリを選んで投稿', 'Choose an app to post'],
    notesheet: ['開いた画面で X、Instagram、Facebook などを選んでください。投稿文は自動では入らないので、先にコピーしておくと貼り付けられます。', 'Pick X, Instagram, Facebook or another app on the next screen. The text is not added for you, so copy it first and paste it in.'],
    notepc: ['ボタンを押すと、動画を保存してから投稿先のサイトを開きます。開いた画面で、保存した動画を選んでください。Xには投稿文が入った状態で開きます。', 'Each button saves the video and opens the site. Add the saved video there. X opens with your text filled in.'],
    tag: ['#旅路ムービー', '#JourneyMovie'], ptext: ['投稿文', 'Post text'], copy: ['投稿文をコピー', 'Copy text'], copied: ['コピーしました', 'Copied'], nocopy: ['コピーできませんでした。投稿文を長押しして選んでください。', 'Copying failed. Select the text and copy it yourself.'],
    noshare: ['共有の画面を開けませんでした。「保存する」で保存してから、アプリで投稿してください。', 'The share screen did not open. Save the video, then post it from the app.'], play: ['再生', 'Play'], pause: ['停止', 'Pause'], seek: ['再生位置', 'Playback position'], preview: ['プレビュー', 'Preview'], prog: ['動画づくりの進み具合', 'Video progress'],
    air: ['空路', 'Flights'], local: ['その他', 'Other'], times: [n => n + '回', (n, k) => k === 'air' ? `${n} flight${n === 1 ? '' : 's'}` : `${n} ride${n === 1 ? '' : 's'}`],
    credit: ['地図 Natural Earth ／ 駅データ station_database（CC BY 4.0）／ 都市 GeoNames（CC BY 4.0）／ 空港 OurAirports', 'Map: Natural Earth. Stations: station_database (CC BY 4.0). Cities: GeoNames (CC BY 4.0). Airports: OurAirports.'],
    stats: ['利用状況を知るため、Cloudflare Web Analytics で閲覧数、国、端末の種類、参照元、表示の速さと、動画が作られた回数（形と長さ）を計測しています。Cookieは使いません。選んだファイルや移動の内容は送りません。', 'To see how the site is used, Cloudflare Web Analytics measures page views, country, device type, referring site, loading speed and how many videos are made (shape and length). It sets no cookies. Your files and trips are never sent.'],
    reading: ['読み込んでいます…', 'Reading…'], working: ['移動を調べています…', 'Looking for trips…'],
    tlok: [n => `タイムライン ${n}件`, n => `Timeline, ${n} records`], flok: [n => `フライト ${n}便`, n => `${n} flight${n === 1 ? '' : 's'}`], dup: ['読み込み済みの便です', 'Already added'],
    need: ['タイムラインのJSONを選んでください。', 'Choose your Timeline JSON file.'], next: ['続けて、タイムラインのJSONを選んでください。', 'Now choose your Timeline JSON file.'],
    fail: [m => '移動を調べられませんでした。' + m, m => 'Your trips could not be worked out. ' + m], guess: ['（推定）', ' (estimated)'],
    del: ['消す', 'Remove'], split: ['分ける', 'Split'], change: ['乗り継いだ駅', 'Changed at'],
    noline: ['その2駅は新幹線の線路でつながっていません。', 'Those two stations are not connected by Shinkansen tracks.'], badyear: [p => `選んだ期間（${p}）の日時を入れてください。`, p => `Enter a date and time within ${p}.`], badap: ['空港の3文字コードを確かめてください（例 HND、CTS）。', 'Check the three-letter airport codes, for example HND or CTS.'],
    done: [(w, h, s, m) => `できました（${w}×${h}、${s}秒、${m} MB）。`, (w, h, s, m) => `Your video is ready (${w}×${h}, ${s} seconds, ${m} MB).`],
    webm: ['このブラウザではWebM形式になりました。Instagramに載せるなら、ChromeかSafariで作り直してください。', ' This browser saved it as WebM. For Instagram, make it again in Chrome or Safari.'],
    stopped: ['動画づくりをやめました。', 'Cancelled.'], failv: [m => '動画を作れませんでした。' + m, m => 'The video could not be made. ' + m],
    e_json: ['JSONが途中で切れているか、壊れています', 'The JSON is cut off or damaged'], e_zip: ['圧縮ファイルです。展開してから選んでください', 'This is a ZIP file. Unzip it first'], e_tl: ['Googleマップのタイムラインとして読めませんでした', 'This is not a Google Maps Timeline file'], e_empty: ['位置の記録が入っていません', 'There are no locations in this file'], e_date: ['日付のある記録が見つかりません', 'No dated records were found.'],
    e_csv: ['時刻と位置の列が見つかりません（Timestamp と Position、または Latitude / Longitude が必要です）', 'Time and position columns are missing (Timestamp with Position, or Latitude and Longitude)'], e_kml: ['時刻つきの位置が入っていないKMLです', 'This KML has no timed positions'], e_fl: ['フライトの軌跡が見つかりませんでした', 'No flight track was found'], e_enc: ['このブラウザでは動画を書き出せません。最新の Chrome、Edge、Safari をお使いください', 'This browser cannot export video. Please use a current Chrome, Edge or Safari.'],
    e_map: ['細かい地図を読み込めなかったため、粗い地図で表示しています。', 'The detailed map did not load, so a simpler one is shown.'],
  };
  // 駅名・地名のローマ字
  const N = {}; const names = `東京 Tokyo;上野 Ueno;大宮 Omiya;小山 Oyama;宇都宮 Utsunomiya;那須塩原 Nasushiobara;新白河 Shin-Shirakawa;郡山 Koriyama;福島 Fukushima;白石蔵王 Shiroishi-Zao;仙台 Sendai;古川 Furukawa;くりこま高原 Kurikoma-Kogen;一ノ関 Ichinoseki;水沢江刺 Mizusawa-Esashi;北上 Kitakami;新花巻 Shin-Hanamaki;盛岡 Morioka;いわて沼宮内 Iwate-Numakunai;二戸 Ninohe;八戸 Hachinohe;七戸十和田 Shichinohe-Towada;新青森 Shin-Aomori;品川 Shinagawa;新横浜 Shin-Yokohama;小田原 Odawara;熱海 Atami;三島 Mishima;新富士 Shin-Fuji;静岡 Shizuoka;掛川 Kakegawa;浜松 Hamamatsu;豊橋 Toyohashi;三河安城 Mikawa-Anjo;名古屋 Nagoya;岐阜羽島 Gifu-Hashima;米原 Maibara;京都 Kyoto;新大阪 Shin-Osaka;新神戸 Shin-Kobe;西明石 Nishi-Akashi;姫路 Himeji;相生 Aioi;岡山 Okayama;新倉敷 Shin-Kurashiki;福山 Fukuyama;新尾道 Shin-Onomichi;三原 Mihara;東広島 Higashi-Hiroshima;広島 Hiroshima;新岩国 Shin-Iwakuni;徳山 Tokuyama;新山口 Shin-Yamaguchi;厚狭 Asa;新下関 Shin-Shimonoseki;小倉 Kokura;博多 Hakata;新鳥栖 Shin-Tosu;久留米 Kurume;筑後船小屋 Chikugo-Funagoya;新大牟田 Shin-Omuta;新玉名 Shin-Tamana;熊本 Kumamoto;新八代 Shin-Yatsushiro;新水俣 Shin-Minamata;出水 Izumi;川内 Sendai (Kagoshima);鹿児島中央 Kagoshima-Chuo;熊谷 Kumagaya;本庄早稲田 Honjo-Waseda;高崎 Takasaki;上毛高原 Jomo-Kogen;越後湯沢 Echigo-Yuzawa;浦佐 Urasa;長岡 Nagaoka;燕三条 Tsubame-Sanjo;新潟 Niigata;安中榛名 Annaka-Haruna;軽井沢 Karuizawa;佐久平 Sakudaira;上田 Ueda;長野 Nagano;飯山 Iiyama;上越妙高 Joetsu-Myoko;糸魚川 Itoigawa;黒部宇奈月温泉 Kurobe-Unazukionsen;富山 Toyama;新高岡 Shin-Takaoka;金沢 Kanazawa;小松 Komatsu;加賀温泉 Kagaonsen;芦原温泉 Awaraonsen;福井 Fukui;越前たけふ Echizen-Takefu;敦賀 Tsuruga;奥津軽いまべつ Okutsugaru-Imabetsu;木古内 Kikonai;新函館北斗 Shin-Hakodate-Hokuto;武雄温泉 Takeo-Onsen;嬉野温泉 Ureshino-Onsen;新大村 Shin-Omura;諫早 Isahaya;長崎 Nagasaki;札幌 Sapporo;旭川 Asahikawa;函館 Hakodate;帯広 Obihiro;釧路 Kushiro;北見 Kitami;青森 Aomori;秋田 Akita;山形 Yamagata;いわき Iwaki;水戸 Mito;さいたま Saitama;千葉 Chiba;横浜 Yokohama;甲府 Kofu;松本 Matsumoto;四日市 Yokkaichi;津 Tsu;大阪 Osaka;神戸 Kobe;奈良 Nara;和歌山 Wakayama;鳥取 Tottori;松江 Matsue;山口 Yamaguchi;徳島 Tokushima;高松 Takamatsu;松山 Matsuyama;高知 Kochi;福岡 Fukuoka;北九州 Kitakyushu;佐賀 Saga;佐世保 Sasebo;大分 Oita;宮崎 Miyazaki;鹿児島 Kagoshima;那覇 Naha;石垣 Ishigaki;東北新幹線 Tohoku Shinkansen;東海道新幹線 Tokaido Shinkansen;山陽新幹線 Sanyo Shinkansen;九州新幹線 Kyushu Shinkansen;上越新幹線 Joetsu Shinkansen;北陸新幹線 Hokuriku Shinkansen;北海道新幹線 Hokkaido Shinkansen;西九州新幹線 Nishi-Kyushu Shinkansen`;
  for (const s of names.split(';')) { const i = s.indexOf(' '); N[s.slice(0, i)] = s.slice(i + 1); }
  let saved = null; try { saved = localStorage.getItem('tabiji-lang'); } catch (e) { /* 保存できない環境 */ }
  const q = (location.search.match(/[?&]lang=(ja|en)/) || [])[1];
  TL.lang = q || (saved === 'ja' || saved === 'en' ? saved : /^ja/i.test(navigator.language || '') ? 'ja' : 'en');
  TL.t = (k, ...a) => { const v = (T[k] || [k, k])[TL.lang === 'ja' ? 0 : 1]; return typeof v === 'function' ? v(...a) : v; };
  TL.nm = n => TL.lang === 'ja' ? n : N[n] || n;
  TL.num = n => Math.round(n).toLocaleString('en-US');
  TL.setLang = l => { TL.lang = l; try { localStorage.setItem('tabiji-lang', l); } catch (e) { /* 次回は端末の言語に戻る */ } TL.applyLang(); };
  TL.applyLang = () => {
    document.documentElement.lang = TL.lang; document.title = TL.t('app');
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = TL.t(e.dataset.t); });
    document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', TL.t(e.dataset.a)));
    document.querySelectorAll('[data-p]').forEach(e => { e.placeholder = TL.t(e.dataset.p); });
    document.querySelectorAll('[data-lang]').forEach(e => e.setAttribute('aria-pressed', e.dataset.lang === TL.lang));
  };
  TL.I18N = T;
})(self.TL);

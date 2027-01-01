# 旅路ムービー / Journey Movie

[English](#english)

Googleマップのタイムラインとフライトの記録から、1年の移動を短い動画（MP4）にするWebアプリです。

- 形：Instagramリール（1080×1920）／正方形（1080×1080）
- 長さ：15秒／30秒
- 期間：1年、または好きな開始日から終了日まで。月別のグラフは、31日以内なら日別、2年を超えると年別に変わります
- 日本語と英語、キロメートルとマイルに対応
- 世界中の地図に対応。海外では国境・州境・湖も描き、狭い範囲では細かい地図に切り替わります
- 移動を起きた順に1つの点がたどり、距離・回数・月別グラフが同時に増えていきます
- 選んだファイルは外部に送信しません。読み込みも動画の書き出しもブラウザの中だけで行います。外部との通信は、閲覧数と動画の作成回数の計測（Cloudflare Web Analytics）だけを `index.html` の Content-Security-Policy で許可しています

## 使い方

ビルドは要りません。`index.html` をブラウザで開くと動きます。

CSS・JS・データを変えたときは `node tools/stamp.js` を実行してください。`index.html` の読み込み先に付く番号（`?v=…`）が変わり、ブラウザに残った古いファイルが使われなくなります。

公開するときは GitHub Pages を使えます。リポジトリの Settings → Pages で「Deploy from a branch」を選び、ブランチと `/ (root)` を指定してください。

1. タイムラインのJSONと、あればフライトのCSV・KMLをまとめて選ぶ
2. 期間（年、または開始日と終了日）、飛行機と新幹線の一覧、ぼかす場所を確かめる
3. 形・長さ・見出しを選び「動画を作る」

ファイルがなくても「架空のデータで試す」で動きを確認できます。

### 対応ブラウザ

動画の書き出しに WebCodecs を使います（最新の Chrome、Edge、Safari）。使えないブラウザでは画面を録画する方式に切り替わり、WebM形式になることがあります。動作確認は Chrome で行っています。

### SNSへの投稿

- スマホ：「アプリを選んで投稿」で端末の共有画面を開き、X・Instagram・Facebookなどに動画を渡します
- PC：X・Instagram・Facebookのボタンで動画を保存し、投稿先のサイトを開きます。動画は開いた画面で選びます
- 自動で投稿することはありません。投稿文は、送信前に自由に直せます

## 読み込める形式

| 種類 | 形式 |
| --- | --- |
| タイムライン | iPhoneの書き出し（配列のJSON）、Androidの書き出し（`semanticSegments`）、以前のGoogleデータエクスポート（`timelineObjects`、`Records.json`） |
| フライトCSV | Flightradar24 の形式（`Timestamp`,`Position` など）、または時刻と `Latitude` / `Longitude` の列があるもの。時差の指定がない時刻は世界標準時として読みます |
| フライトKML | 時刻つきの点（`Placemark` と `when`）、または `gx:Track` |

## 移動の分け方

- **空路**：フライトの記録があればその軌跡と距離。なければ、速さと空港からの距離で見つけ、推定の経路で描きます
- **新幹線**：線路の近くを速く動いた区間を見つけ、前後の駅を推定します。距離は駅間の線路の長さです。一部の駅間は地図上の長さからの推計です
- **その他**：残りの移動。Googleが記録した移動距離を使います

知っておいてほしいこと：

- 位置の記録からの推定なので、駅が1つずれたり、短い乗り継ぎを1本と数えたりすることがあります。画面の一覧で直せます
- 山形・秋田新幹線の在来線区間、海外の高速鉄道は「その他」になります
- 新幹線に乗っていない年は、動画に「新幹線」の行を出しません
- 地球を一周する移動は、線が地図の端で切れることがあります
- 日付は、使っている端末の時間帯で区切ります

## 位置のぼかし

長くいた場所（のべ36時間以上など）のまわりを、近くの主要な駅や街の中心にまとめます。円の中心を自宅ではなく駅や街に置くので、空白の中心から自宅を逆算されにくくなります。1年より短い期間を選んだときも、前後を含む1年分の滞在から長くいた場所を見つけます。短い滞在や、チェックを外した場所はそのまま描かれます。公開する前に動画を見て確かめてください。

## 構成

```
index.html        画面
css/style.css
js/util.js        距離の計算など、どこからも使う関数と定数
js/parse.js       ファイルの読み込み
js/classify.js    空路・新幹線の判定
js/engine.js      ぼかしと、時刻順の組み立て
js/paint.js       動画の色・書体と、描くための関数
js/map.js         動画の地図（向きと大きさ、陸地、なめらかな線）
js/panel.js       動画のパネル（距離・回数と棒グラフ）
js/movie.js       時間割と、1コマずつの描画
js/export.js      MP4の書き出し
js/i18n.js        日本語と英語の文言
js/sample.js      架空のデータ
js/demo.js        トップの動画の例。見えている間だけ再生する
js/app.js         画面の動き
js/analytics.js   閲覧数の計測。複製して使うときは TOKEN と HOST を自分のものに変えるか、TOKEN を空にする
media/            トップの動画の例（架空のデータで作ったもの）
made/             動画の作成回数を数えるための空ページ
data/             地図・駅・空港・都市
tools/stamp.js    読み込み先に番号を付ける
fonts/ vendor/    同梱の書体とライブラリ
```

## 使っているデータとライブラリ

- 地図：[Natural Earth](https://www.naturalearthdata.com/)（パブリックドメイン）。国境の描き方もこのデータに従っており、特定の立場を示すものではありません
- 駅：[station_database](https://github.com/Seo-4d696b75/station_database)（CC BY 4.0、新幹線の駅だけを抜き出し）
- 都市：[GeoNames](https://www.geonames.org/)（CC BY 4.0、人口で絞り込み）
- 空港：[OurAirports](https://ourairports.com/data/)（パブリックドメイン）
- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer)（MIT）
- 書体：Manrope、Noto Sans JP（SIL Open Font License 1.1、文字を絞って同梱）

## English

Journey Movie turns your Google Maps Timeline into a 15 or 30 second MP4, as an Instagram Reel (1080×1920) or a square (1080×1080).

- **Private by design.** Your files stay on your device. Reading them and making the video both happen in the browser, and the page's Content-Security-Policy blocks all outside connections except usage analytics: page views and the number of videos made (Cloudflare Web Analytics, no cookies).
- **Run it.** Open `index.html`. There is no build step. Use "Try it with made-up data" to see it work without your own files.
- **Timeline files.** iPhone and Android exports, plus older Google Takeout files (`timelineObjects`, `Records.json`).
- **Flight files (optional).** Flightradar24 CSV or KML, or any CSV with time, latitude and longitude. Times without an offset are read as UTC. Flights without a file are found in your Timeline and drawn along an estimated route.
- **Any period.** Pick a year, or a start and end date. The chart shows days for up to 31 days, months for up to two years, and years beyond that.
- **Works worldwide.** Japan's Shinkansen has its own category. High-speed trains elsewhere count as "Other".
- **Blurring.** Places where you spent a long time are gathered into the nearest main station or city centre. Short stays are drawn as they are, so check the video before you share it.
- **Browsers.** Current Chrome, Edge or Safari. Tested in Chrome so far.

Borders follow Natural Earth and do not express a position on any dispute.

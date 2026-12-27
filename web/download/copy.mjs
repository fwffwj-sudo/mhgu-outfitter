export const editions=[
 {
  lang:'zh-CN',path:'',label:'中文',language:'切换语言',brand:'猎装工坊',
  title:'猎装工坊 · MHGU 离线配装器安卓下载',
  heading:['MHGU','离线配装器'],
  summary:'选好想发动的技能，用自己的护石搜出整套装备。每件防具该插什么珠子，配装器都会列出来。',
  note:'中文界面 · 首次打开即可离线使用',
  download:'下载 Android 版',web:'打开网页版',scan:'手机扫码下载',
  guide:'安装与存档',preview:'安卓界面预览',zoom:'查看大图',
  tabs:['点孔装珠','自动配装','余孔排序'],
  features:[
   ['按技能找装备','用护石库里的全部护石、指定护石，或不带护石搜索。按防御力或剩余孔位排序，选中方案后还能继续手动调整。'],
   ['按 GU 规则算技能','点空孔就能装珠，技能点随之更新。可以核对负技能、螳螂套、胴系统倍加和二名技能。'],
   ['带着护石库离线用','装备数据和搜索功能都在手机里。护石、配装和草稿保存在本机，能通过 JSON 备份在 App 和网页版之间迁移。']
  ],
  instructions:[
   ['安装测试版','用安卓手机浏览器下载 APK，打开文件并按系统提示安装「猎装工坊」。需要 Android 8.0 或更高版本和较新的 Android 系统 WebView。'],
   ['从网页版迁移','在原浏览器点「导出备份」，把 JSON 文件存到手机。在 App 点「恢复备份」，选择文件，核对护石和配装数量后确认。'],
   ['保留原来的配装','网页和 App 分开保存数据。恢复时会覆盖目标端当前存档。恢复、换机或卸载前，请先把原存档导出到应用以外的位置。']
  ],
  verify:'版本与文件校验',release:'GitHub 发布页',source:'源代码',credits:'资料与署名',
  disclaimer:'非官方玩家工具，与 CAPCOM 无隶属关系。游戏及相关名称归各自权利人所有。'
 },
 {
  lang:'ja',path:'ja/',label:'日本語',language:'言語を選択',brand:'MHGU Outfitter',
  title:'MHGU スキルシミュレーター | Android 版ダウンロード',
  heading:['MHGU','スキルシミュレーター'],
  summary:'発動させたいスキルを選んで、手持ちのお守りで組める装備を検索。どの部位にどの装飾品を付けるかも確認できます。',
  note:'アプリとウェブ版の表示は中国語（簡体字）です。アプリは初回からオフラインで使えます。',
  download:'APK をダウンロード',web:'ウェブ版を開く',scan:'スマホでスキャン',
  guide:'インストールとデータ移行',preview:'Android 版の画面',zoom:'画像を拡大',
  tabs:['装飾品','装備検索','空きスロット順'],
  features:[
   ['スキルから装備を検索','登録したお守りをすべて使うか、特定のお守りを指定するか、お守りなしで検索できます。防御力や空きスロット数で並べ替えて、候補を手動で調整できます。'],
   ['MHGU のスキル計算','空きスロットをタップして装飾品を付けると、スキルポイントが更新されます。マイナススキル、ネセト装備、胴系統倍加、二つ名スキルに対応しています。'],
   ['オフラインで使える','装備データと検索機能をアプリに収録。お守り、装備セット、編集中の装備は端末に保存されます。JSON ファイルでウェブ版とデータを移行できます。']
  ],
  instructions:[
   ['テスト版をインストール','Android 端末のブラウザで APK をダウンロードし、ファイルを開いて画面の案内に従います。アプリ名は「猎装工坊」です。Android 8.0 以上と新しい Android System WebView が必要です。'],
   ['ウェブ版から移行','元のブラウザで「导出备份」（バックアップを書き出す）を選び、JSON ファイルをスマホに保存します。アプリで「恢复备份」（復元）を選び、ファイルを開いてお守りと装備セットの件数を確認します。'],
   ['復元前にバックアップ','ウェブ版とアプリの保存先は別です。復元すると移行先のデータが上書きされます。復元、機種変更、アンインストールの前に、バックアップをアプリの外に保存してください。']
  ],
  verify:'バージョンとファイルの検証',release:'GitHub リリース',source:'ソースコード',credits:'出典とクレジット',
  disclaimer:'有志による非公式ツールです。CAPCOM との提携関係はありません。ゲームや名称の権利は各権利者に帰属します。'
 },
 {
  lang:'en',path:'en/',label:'English',language:'Select language',brand:'MHGU Outfitter',
  title:'MHGU Outfitter | Offline armor set builder for Android',
  heading:['MHGU','Armor Set Builder'],
  summary:'Choose your skills and find armor sets that work with your charms. See exactly which decorations go in each piece.',
  note:'The app and web tool are in Simplified Chinese. The app works offline from the first launch.',
  download:'Download for Android',web:'Open web app',scan:'Scan to download',
  guide:'Installation and saves',preview:'Android screenshots',zoom:'View full size',
  tabs:['Decorations','Set search','Free slots'],
  features:[
   ['Find a set by skill','Search with your entire charm collection, a specific charm or no charm at all. Sort by defense or free slots and fine-tune any result by hand.'],
   ['Check MHGU skill points','Tap an empty slot to add a decoration and see the new totals. The calculator accounts for negative skills, Neset armor, Torso Up and Deviant skills.'],
   ['Take your builds offline','The equipment database and search engine run on your phone. Your charms, saved sets and draft stay on the device. Move them between the app and web tool with a JSON backup.']
  ],
  instructions:[
   ['Install the beta','Download the APK in your Android browser, open it and follow the prompts to install 猎装工坊. You’ll need Android 8.0 or later and a recent version of Android System WebView.'],
   ['Bring your web saves','Select 导出备份 (Export backup) in the browser you used for your builds. Save the JSON file to your phone. In the app, tap 恢复备份 (Restore backup), choose the file and check the charm and set counts before confirming.'],
   ['Keep a copy','The app and browser store data separately. Restoring replaces the data on the destination. Export a backup outside the app before you restore, switch phones or uninstall.']
  ],
  verify:'Version and file verification',release:'GitHub release',source:'Source code',credits:'Credits',
  disclaimer:'An unofficial fan tool with no affiliation to CAPCOM. Game titles and related names belong to their respective owners.'
 }
]

const rows = `
请输入 1 至 31 的整数，或留空。|Enter a whole number from 1 to 31, or leave blank.|1から31までの整数を入力するか、空欄にしてください。|1부터 31 사이의 정수를 입력하거나 비워 두세요.
一杯奶茶|Milk tea|ミルクティー|밀크티
一顿好饭|A nice meal|ごちそう|맛있는 식사
周末去海边|Weekend at the beach|週末の海|주말 바닷가
无法识别本地设置，原数据已保留。请检查扩展版本。|Unrecognized settings. Original data retained. Check your extension version.|設定を認識できません。元のデータは保持されています。拡張機能のバージョンを確認してください。|설정을 인식할 수 없습니다. 원본 데이터는 보존되었습니다. 확장 버전을 확인하세요.
计划日期或时区不一致，未覆盖原数据。|Plan dates or time zones conflict. Original data retained.|計画の日付または時間帯が一致しません。元のデータは保持されています。|일정 날짜 또는 시간대가 일치하지 않습니다. 원본 데이터는 보존되었습니다.
最多设置五个目标。|Choose up to five goals.|目標は5件までです。|목표는 최대 5개입니다.
请检查目标名称、金额和累计方式。|Check the goal name, amount and tracking mode.|目標名、金額、集計方法を確認してください。|목표 이름, 금액 및 진행 방식을 확인하세요.
目标起始日期无效。|Invalid goal start date.|目標の開始日が無効です。|목표 시작일이 잘못되었습니다.
另一处已更新设置，请刷新后重试。|Settings changed elsewhere. Reload and retry.|別の画面で更新されました。再読み込みしてください。|다른 화면에서 설정을 변경했습니다. 새로 고침하세요.
缺少本机密钥，已保留原记录。|Device key missing. Original records retained.|端末の鍵がありません。元の記録は保持されています。|기기 키가 없습니다. 원본 기록은 보존되었습니다.
本机记录未能通过解密校验，已保留原数据。|Local records could not be decrypted. Original data retained.|記録を復号できません。元のデータは保持されています。|기록을 복호화할 수 없습니다. 원본 데이터는 보존되었습니다.
请填写有效的工作时区。|Enter a valid work time zone.|有効な勤務時間帯を入力してください。|유효한 근무 시간대를 입력하세요.
工作时区无效，请使用 Asia/Shanghai 等标准时区。|Use a standard time zone such as Asia/Shanghai.|Asia/Shanghai などの標準時間帯を入力してください。|Asia/Shanghai 등의 표준 시간대를 입력하세요.
当前时间无效。|Invalid current time.|現在時刻が無効です。|현재 시간이 잘못되었습니다.
请使用 YYYY-MM-DD 格式的日期。|Use YYYY-MM-DD.|YYYY-MM-DD 形式で入力してください。|YYYY-MM-DD 형식을 사용하세요.
计划日期无效。|Invalid plan date.|計画日が無効です。|일정 날짜가 잘못되었습니다.
请使用 HH:mm 格式的时间。|Use HH:mm time format.|HH:mm 形式で時刻を入力してください。|HH:mm 형식으로 입력하세요.
请先填写薪酬计划。|Enter a salary plan first.|先に給与計画を入力してください。|먼저 급여 일정을 입력하세요.
月薪须大于零，且不超过 10 亿。|Salary must be above zero and at most one billion.|月給は0より大きく10億以下で入力してください。|월급은 0보다 크고 10억 이하여야 합니다.
请至少选择一个有效工作日。|Choose at least one workday.|勤務日を1日以上選択してください。|근무일을 하나 이상 선택하세요.
下班须晚于上班，暂不支持跨午夜班次。|End time must follow start time on the same day.|終業時刻は同日の始業時刻より後にしてください。|퇴근 시간은 같은 날 출근 시간보다 늦어야 합니다.
午休设置无效。|Invalid break settings.|休憩設定が無効です。|휴식 설정이 잘못되었습니다.
午休须在班次内，且短于整个班次。|Break must fit within and be shorter than the shift.|休憩は勤務時間内かつ勤務時間より短くしてください。|휴식은 근무 시간 안에 있어야 하며 전체 근무보다 짧아야 합니다.
调休安排无效。|Invalid schedule exception.|臨時予定が無効です。|예외 일정이 잘못되었습니다.
调休日期必须标记为工作或休息。|Mark the date as a workday or day off.|臨時予定を勤務日または休日に設定してください。|날짜를 근무일 또는 휴무일로 지정하세요.
历史计划必须使用相同的工作时区。|Past plans must share one work time zone.|履歴の時間帯を統一してください。|과거 일정은 같은 시간대를 사용해야 합니다.
语言|Language|言語|언어
工资币种|Salary currency|給与通貨|급여 통화
跟随系统|System default|システム設定|시스템 설정
薪动日常|Salary Island|給与アイランド|급여 아일랜드
薪动日常 · 设置|Salary Island · Settings|給与アイランド · 設定|급여 아일랜드 · 설정
设置|Settings|設定|설정
薪酬与作息|Salary and schedule|給与と勤務時間|급여 및 근무 시간
快乐清单|Wishlist|ほしいものリスト|위시리스트
偏好与隐私|Preferences and privacy|設定とプライバシー|환경설정 및 개인정보
播放奶茶演示|Try the milk tea demo|ミルクティーのデモを見る|밀크티 데모 보기
在新页面体验虚构工资，不会写入你的记录。|Explore sample earnings in a new tab. Demo data is never saved.|新しいタブで架空の給与を体験できます。デモは保存されません。|새 탭에서 예시 급여를 확인하세요. 데모 데이터는 저장되지 않습니다.
填好月薪和工作时间，看看每小时能赚多少。|Enter your monthly salary and working hours to estimate hourly earnings.|月給と勤務時間を入力して時給を確認しましょう。|월급과 근무 시간을 입력해 예상 시급을 확인하세요.
其他页面已修改设置。重新载入会放弃当前未保存的修改。|Settings changed in another tab. Reloading discards unsaved edits.|別のタブで設定が変更されました。再読み込みで未保存の変更が失われます。|다른 탭에서 설정을 변경했습니다. 새로 고치면 저장하지 않은 변경 사항이 삭제됩니다.
重新载入|Reload|再読み込み|새로 고침
隐私模式已开启|Privacy mode is on|プライバシーモードが有効です|개인정보 보호 모드 사용 중
金额、作息和快乐清单都藏好了。|Amounts, hours and goals are hidden.|金額、勤務時間、目標は非表示です。|금액, 근무 시간 및 목표가 숨겨졌습니다.
关闭隐私模式后编辑|Turn off privacy mode to edit|プライバシーモードを解除して編集|보호 모드 해제 후 편집
月薪|Monthly salary|月給|월급
固定月薪|Fixed monthly salary|固定月給|고정 월급
固定月薪|Fixed monthly salary|固定月給|고정 월급
例如 12000.00|e.g. 12000.00|例 12000.00|예 12000.00
月薪与作息仅用于估算收入和目标进度。保存时在本机加密，不上传。|Salary and hours estimate earnings and goal progress. Data is encrypted on this device.|給与と勤務時間から収入と目標の進捗を推定します。データは端末内で暗号化されます。|급여와 근무 시간으로 수입과 목표 진행률을 추정합니다. 데이터는 기기에서 암호화됩니다.
每周作息|Weekly schedule|週間スケジュール|주간 일정
工作日|Workdays|勤務日|근무일
上下班|Working hours|勤務時間|근무 시간
上班时间|Start time|開始時刻|출근 시간
下班时间|End time|終了時刻|퇴근 시간
至|to|〜|~
有午休|Lunch break|昼休みあり|점심 휴식
午休时间|Break hours|休憩時間|휴식 시간
午休开始|Break starts|休憩開始|휴식 시작
午休结束|Break ends|休憩終了|휴식 종료
午休也计薪|Paid lunch break|有給の昼休み|유급 점심 휴식
工作时区|Work time zone|勤務先の時間帯|근무 시간대
发薪日（可选）|Payday (optional)|給料日（任意）|급여일 (선택)
临时休息与补班|Schedule exceptions|臨時の休暇・出勤|임시 휴무 및 근무
节假日和调休请手动添加，临时安排优先于每周作息。|Add holidays and extra shifts here to override your weekly schedule.|祝日や振替出勤を追加すると週間スケジュールに優先します。|공휴일이나 추가 근무를 입력하면 주간 일정보다 우선합니다.
临时安排日期|Exception date|対象日|예외 날짜
临时安排类型|Exception type|予定の種類|예외 유형
休息|Day off|休み|휴무
补班|Extra shift|臨時出勤|추가 근무
加入计划|Add date|予定に追加|일정 추가
今日全天预计|Estimated full day|本日の予想額|오늘 하루 예상액
每小时|Per hour|1時間あたり|시간당
保存后立即重算今天的收入。过去日期沿用原计划，月中调整后当月合计可能与月薪不同。|Saving recalculates today. Earlier dates keep their plans. Midmonth changes may affect the monthly total.|保存すると本日分を再計算します。過去の計画は保持され、月途中の変更で月合計が月給と異なる場合があります。|저장하면 오늘 수입을 다시 계산합니다. 과거 일정은 유지되며 월중 변경으로 월 합계가 달라질 수 있습니다.
看看我的时薪|Preview hourly pay|時給を確認|시급 미리 보기
预览变更|Preview changes|変更を確認|변경 미리 보기
同意并保存到本机|Save on this device|この端末に保存|이 기기에 저장
我的目标|My goals|自分の目標|내 목표
添加一件喜欢的东西，看看还要工作多久。|Add something you would like to work toward.|ほしいものを目標に追加しましょう。|원하는 것을 목표로 추가하세요.
＋ 添加目标|＋ Add goal|＋ 目標を追加|＋ 목표 추가
目标只用于计算进度，在本机加密保存。每日目标每天重新计算。切换到跨天累计后从当天开始，改名或改价会保留累计起点。|Goals are encrypted locally. Daily goals reset each day. Cumulative tracking starts when selected. Editing a name or price keeps the start date.|目標は端末内で暗号化されます。毎日目標は日ごとにリセットされ、累計は選択日から始まります。名前や価格を変えても開始日は保持されます。|목표는 기기에서 암호화됩니다. 일일 목표는 매일 초기화되고 누적은 선택일부터 시작합니다. 이름이나 가격을 바꿔도 시작일은 유지됩니다.
保存快乐清单|Save wishlist|リストを保存|목록 저장
显示|Display|表示|표시
隐私模式|Privacy mode|プライバシーモード|개인정보 보호 모드
隐藏收入、目标和工具栏进度，保留时间信息。|Hide earnings, goals and toolbar progress. Time stays visible.|収入、目標、ツールバーの進捗を隠し、時間を表示します。|수입, 목표 및 도구 모음 진행률을 숨기고 시간은 표시합니다.
工具栏显示计薪进度|Show toolbar progress|ツールバーに進捗を表示|도구 모음에 진행률 표시
按当天已计薪时间占比显示。隐私模式下自动隐藏。|Shows the share of paid time elapsed. Hidden in privacy mode.|有給時間の経過割合を表示します。プライバシーモードでは非表示です。|유급 시간의 경과 비율을 표시합니다. 보호 모드에서는 숨깁니다.
本机数据|Local data|端末のデータ|기기 데이터
记录在当前浏览器内加密保存，不跨设备同步。使用同一浏览器配置的人仍可打开面板查看。|Records are encrypted in this browser. Anyone using this browser profile can view the panel. Records do not sync between devices.|記録はこのブラウザ内で暗号化されます。同じプロファイルの利用者はパネルを開けます。端末間の同期はありません。|기록은 이 브라우저에서 암호화됩니다. 같은 프로필 이용자는 패널을 볼 수 있습니다. 기기 간 동기화되지 않습니다.
清除全部数据…|Clear all data…|すべてのデータを消去…|모든 데이터 지우기…
目标名称|Goal name|目標名|목표 이름
例如 一杯奶茶|e.g. Milk tea|例 ミルクティー|예: 밀크티
目标金额|Goal amount|目標金額|목표 금액
金额|Amount|金額|금액
进度方式|Tracking mode|集計方法|진행 방식
每日目标|Daily goal|毎日の目標|일일 목표
跨天累计|Cumulative|累計|누적
移除目标|Remove goal|目標を削除|목표 삭제
移除|Remove|削除|삭제
确定清除全部数据？|Clear all data?|すべてのデータを消去しますか？|모든 데이터를 지울까요?
此浏览器中的月薪、历史作息、快乐清单和偏好都会清除，无法恢复。|Salary, schedule history, wishlist and preferences will be permanently deleted from this browser.|このブラウザの給与、勤務履歴、リストと設定を完全に削除します。|이 브라우저의 급여, 일정 기록, 위시리스트 및 설정이 영구 삭제됩니다.
取消|Cancel|キャンセル|취소
确认清除|Confirm deletion|消去する|삭제 확인
给喜欢的东西定个目标。每个目标独立计算，不扣除收入。|Track each goal independently without deducting earnings.|目標を個別に計算します。収入は差し引きません。|수입을 차감하지 않고 각 목표를 독립적으로 계산합니다.
这里的开关会立即生效。|Changes take effect immediately.|変更はすぐに反映されます。|변경 사항은 즉시 적용됩니다.
隐私模式下只显示时间信息。|Only time is shown in privacy mode.|プライバシーモードでは時間だけを表示します。|보호 모드에서는 시간만 표시합니다.
首次保存后，工作时区将锁定。节假日请在下方手动设置。|The work time zone locks after the first save. Add holidays below.|初回保存後、時間帯は固定されます。祝日は以下で追加してください。|처음 저장하면 시간대가 고정됩니다. 공휴일은 아래에서 추가하세요.
已有历史计划。为保证每天的收入按同一时区结算，工作时区已锁定。|Time zone locked to keep historical earnings consistent.|過去の収入との整合性を保つため、時間帯は固定されています。|과거 수입의 일관성을 위해 시간대가 고정되었습니다.
查看面板 ↗|Open dashboard ↗|パネルを開く ↗|패널 열기 ↗
薪酬与作息已保存。|Salary and schedule saved.|給与と勤務時間を保存しました。|급여와 근무 시간을 저장했습니다.
快乐清单已保存。|Wishlist saved.|リストを保存しました。|목록을 저장했습니다.
隐私偏好已保存。|Privacy settings saved.|プライバシー設定を保存しました。|개인정보 설정을 저장했습니다.
工具栏偏好已保存。|Toolbar settings saved.|ツールバー設定を保存しました。|도구 모음 설정을 저장했습니다.
隐私模式已关闭。|Privacy mode disabled.|プライバシーモードを解除しました。|보호 모드를 해제했습니다.
本机数据已清除。|Local data cleared.|端末のデータを消去しました。|기기 데이터를 삭제했습니다.
请输入正数金额，最多保留两位小数。|Enter a positive amount with up to two decimal places.|小数点以下2桁までの正の金額を入力してください。|소수점 이하 두 자리까지의 양수를 입력하세요.
金额须大于零且不超过 10 亿。|Enter an amount above zero and at most one billion.|0より大きく10億以下の金額を入力してください。|0보다 크고 10억 이하인 금액을 입력하세요.
请选择今天或以后的日期。|Choose today or a later date.|本日以降の日付を選んでください。|오늘 이후의 날짜를 선택하세요.
本月没有计薪时间，请检查工作日或临时安排。|No paid hours this month. Check workdays and exceptions.|今月の有給時間がありません。勤務日と臨時予定を確認してください。|이번 달 유급 시간이 없습니다. 근무일과 예외 일정을 확인하세요.
日期或计划已变化，请重新预览。|Date or schedule changed. Preview again.|日付または予定が変わりました。再度確認してください。|날짜 또는 일정이 바뀌었습니다. 다시 미리 보세요.
请先在「薪酬与作息」保存月薪和作息。|Save salary and schedule first.|先に給与と勤務時間を保存してください。|먼저 급여와 근무 시간을 저장하세요.
请填写目标名称。|Enter a goal name.|目標名を入力してください。|목표 이름을 입력하세요.
`.trim().split('\n').map(line => line.split('|'));
const entries = new Map(rows.map(row => [row[0], row]));
export function translate(text, language) {
  const index = {'en':1,'ja':2,'ko':3}[language?.split('-')[0]] || 0;
  return entries.get(text)?.[index] ?? text;
}
const byTranslation = new Map(rows.flatMap(row => row.map(text => [text, row[0]])));
export function localize(root, language) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode;
    const current = node.data.trim();
    const source = byTranslation.get(current);
    if (source) node.data = node.data.replace(current, translate(source, language));
  }
  for (const element of root.querySelectorAll('[aria-label],[placeholder]')) {
    for (const attr of ['aria-label','placeholder']) {
      const value = element.getAttribute(attr);
      if (!value) continue;
      const source = rows.find(row => row.includes(value));
      if (source) element.setAttribute(attr, translate(source[0], language));
    }
  }
}

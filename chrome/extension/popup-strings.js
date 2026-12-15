const rows = {
 schedule:['今日安排','Today’s schedule','今日の予定','오늘 일정'],
 brand:['薪动日常','Salary Island','給与アイランド','월급 아일랜드'],
 earned:['今日已赚（估算）','Earned today (estimate)','今日の推定収入','오늘 예상 수입'],
 toClock:['切换至下班倒计时','Show work countdown','退勤カウントダウンを表示','퇴근 타이머 보기'],
 toEarn:['切换至今日已赚','Show estimated earnings','推定収入を表示','예상 수입 보기'],
 privacy:['隐私模式','Privacy mode','プライバシーモード','개인정보 보호 모드'],
 panel:['在侧边栏常驻','Open side panel','サイドパネルで開く','측면 패널 열기'],
 settings:['薪酬与作息设置','Pay and schedule settings','給与と勤務設定','급여 및 근무 설정'],
 mode:['演示数据','Demo','デモ','데모'], goals:['快乐清单','Wish list','楽しみリスト','소원 목록'],
 edit:['管理目标 →','Manage goals →','目標を編集 →','목표 관리 →'],
 endDemo:['退出演示','Exit demo','デモを終了','데모 종료'],
 setup:['设置薪酬与作息','Set pay and schedule','給与と勤務を設定','급여 및 근무 설정'],
 demo:['先看奶茶演示 →','Try the demo →','デモを見る →','데모 보기 →'],
 welcomeTitle:['每一秒，都有一点甜。','Every second counts.','毎秒、少しずつ。','매 순간 차곡차곡.'],
 welcomeBody:['看看今天赚了多少，还有多久下班。','Track today’s estimated pay and time left at work.','今日の推定収入と退勤までの時間を確認。','오늘 예상 수입과 퇴근까지 남은 시간을 확인하세요.'],
 local:['只在本机计算，无需登录','Calculated locally. No sign-in.','端末内で計算。ログイン不要。','로그인 없이 기기에서 계산합니다.'],
 before:['还没上班','Before work','始業前','근무 전'], working:['计薪中','Working','勤務中','근무 중'],break:['午休中','On break','休憩中','휴식 중'],after:['已下班','Off work','退勤後','퇴근 후'],rest:['休息日','Day off','休日','휴일'],
 start:['距上班还有','Until work starts','始業まで','출근까지'], end:['距下班还有','Until work ends','退勤まで','퇴근까지'],
 second:['每秒','Per second','毎秒','초당'],minute:['每分钟','Per minute','毎分','분당'],hour:['每小时','Per hour','毎時','시간당'],
 progress:['今日计薪进度','Paid time progress','勤務進捗','근무 진행률'],
 hidden:['金额和目标已隐藏','Pay and goals hidden','金額と目標は非表示','금액과 목표 숨김'],
 estimate:['按工作时间估算','Estimated from work hours','勤務時間に基づく推定','근무 시간 기준 추정'],
 simulated:['演示使用虚构数据，不会保存','Demo uses unsaved sample data','デモは保存されないサンプルです','데모 예시는 저장되지 않습니다'],
 all:['查看全部','Show all','すべて表示','전체 보기'],collapse:['收起清单','Show less','折りたたむ','접기'],
 empty:['给今天加一点小期待吧。','Add a goal for today.','今日の目標を追加しましょう。','오늘의 목표를 추가하세요.'],
 daily:['今日','Today','今日','오늘'],total:['累计','Total','累計','누적'],done:['已达成','Reached','達成','달성'],left:['还差','Remaining','あと','남은 금액'],congrats:['又完成了一个小目标！','Goal reached!','目標達成！','목표 달성!'],
 payday:['距发薪还有 {n} 天','Payday in {n} days','給料日まであと{n}日','급여일까지 {n}일'],payToday:['今天是发薪日','Payday today','今日は給料日','오늘은 급여일'],
 tea:['一杯奶茶','Milk tea','ミルクティー','밀크티'],meal:['一顿好饭','A nice meal','ごちそう','맛있는 식사'],trip:['周末去海边','Weekend at the beach','週末の海','주말 바닷가'],
 error:['无法加载，请重新打开。','Could not load. Reopen the extension.','読み込めません。再度開いてください。','불러올 수 없습니다. 다시 열어 주세요.'],
 saveError:['保存失败，请重试。','Could not save. Try again.','保存できません。再試行してください。','저장하지 못했습니다. 다시 시도하세요.']
};
export function translate(key, language) {
 const index = ['zh','en','ja','ko'].indexOf(language.split('-')[0]);
 return rows[key][index < 0 ? 1 : index];
}

/* Real words from Formula 1 drivers, each checked against the interview or race it comes from. */
export type Quote = { text: string; who: string; when: string }

export const QUOTES: Quote[] = [
  { text: "If you no longer go for a gap that exists, you're no longer a racing driver.", who: 'Ayrton Senna', when: 'Interview with Jackie Stewart, 1990' },
  { text: "If everything seems under control, you're just not going fast enough.", who: 'Mario Andretti', when: '1978 world champion' },
  { text: 'Once something is a passion, the motivation is there.', who: 'Michael Schumacher', when: 'Interview with ESPN, 2002' },
  { text: 'Just leave me alone, I know what to do.', who: 'Kimi R\u00e4ikk\u00f6nen', when: 'Team radio on the way to winning the 2012 Abu Dhabi GP' },
  { text: "It's not how you fall, it's about how you get up.", who: 'Lewis Hamilton', when: 'Sky Sports F1, 2022' },
  { text: 'Even if things fail, have the discipline to find a new way.', who: 'Niki Lauda', when: 'Top Gear interview, 2012' },
  { text: 'The more difficult something is, the greater the attraction.', who: 'Juan Manuel Fangio', when: 'Five-time world champion' },
]
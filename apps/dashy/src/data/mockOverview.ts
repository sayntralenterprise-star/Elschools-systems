export interface EarningsPoint {
  day: string
  totalCollections: number
  feesCollection: number
}

export const EARNINGS_PERIODS = ['Jan 20, 2019', 'Feb 20, 2019', 'Mar 20, 2019'] as const
export type EarningsPeriod = (typeof EARNINGS_PERIODS)[number]

export const EARNINGS_BY_PERIOD: Record<
  EarningsPeriod,
  { totalLabel: string; feesLabel: string; series: EarningsPoint[] }
> = {
  'Jan 20, 2019': {
    totalLabel: '$ 75,000',
    feesLabel: '$ 15,000',
    series: [
      { day: 'Mon', totalCollections: 55, feesCollection: 55 },
      { day: 'Tue', totalCollections: 12, feesCollection: 20 },
      { day: 'Wed', totalCollections: 62, feesCollection: 55 },
      { day: 'Thu', totalCollections: 72, feesCollection: 14 },
      { day: 'Fri', totalCollections: 52, feesCollection: 78 },
      { day: 'Sat', totalCollections: 68, feesCollection: 55 },
      { day: 'Sun', totalCollections: 90, feesCollection: 80 },
    ],
  },
  'Feb 20, 2019': {
    totalLabel: '$ 82,400',
    feesLabel: '$ 18,500',
    series: [
      { day: 'Mon', totalCollections: 42, feesCollection: 35 },
      { day: 'Tue', totalCollections: 58, feesCollection: 40 },
      { day: 'Wed', totalCollections: 48, feesCollection: 52 },
      { day: 'Thu', totalCollections: 84, feesCollection: 46 },
      { day: 'Fri', totalCollections: 66, feesCollection: 72 },
      { day: 'Sat', totalCollections: 79, feesCollection: 62 },
      { day: 'Sun', totalCollections: 94, feesCollection: 85 },
    ],
  },
  'Mar 20, 2019': {
    totalLabel: '$ 91,200',
    feesLabel: '$ 21,000',
    series: [
      { day: 'Mon', totalCollections: 50, feesCollection: 44 },
      { day: 'Tue', totalCollections: 64, feesCollection: 38 },
      { day: 'Wed', totalCollections: 74, feesCollection: 61 },
      { day: 'Thu', totalCollections: 60, feesCollection: 54 },
      { day: 'Fri', totalCollections: 88, feesCollection: 75 },
      { day: 'Sat', totalCollections: 82, feesCollection: 70 },
      { day: 'Sun', totalCollections: 96, feesCollection: 89 },
    ],
  },
}

export const EXPENSES_BARS = [
  { label: 'Jan 2019', amountLabel: '$ 15,000', valueK: 125, color: '#2DD4BF' },
  { label: 'Feb 2019', amountLabel: '$ 10,000', valueK: 100, color: '#3B82F6' },
  { label: 'Mar 2019', amountLabel: '$ 8,000', valueK: 75, color: '#F59E0B' },
] as const

export const TRAFFIC_CHANNELS = [
  { name: 'Direct', count: '12,890', percent: 50, color: '#2DD4BF' },
  { name: 'Search', count: '7,245', percent: 27, color: '#3B82F6' },
  { name: 'Referrals', count: '4,256', percent: 8, color: '#F59E0B' },
  { name: 'Social', count: '500', percent: 7, color: '#EF4444' },
] as const

export const NOTICE_BOARD_ITEMS = [
  {
    id: 'n1',
    date: '16 June, 2019',
    badgeColor: '#2DD4BF',
    title: 'Great School manag mene esom text of the printing.',
    author: 'Jennyfar Lopez',
    timeAgo: '5 min ago',
  },
  {
    id: 'n2',
    date: '16 June, 2019',
    badgeColor: '#FACC15',
    title: 'Great School manag printing.',
    author: 'Jennyfar Lopez',
    timeAgo: '5 min ago',
  },
  {
    id: 'n3',
    date: '16 June, 2019',
    badgeColor: '#EC4899',
    title: 'Great School manag meneesom.',
    author: 'Jennyfar Lopez',
    timeAgo: '5 min ago',
  },
  {
    id: 'n4',
    date: '15 June, 2019',
    badgeColor: '#3B82F6',
    title: 'Annual Science Fair registration closes Friday at 4 PM.',
    author: 'Dr. Alan Grant',
    timeAgo: '2 hrs ago',
  },
] as const

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './marketSnapshot'

export default function MarketPriceChart({ data, color }: { data: { time: string; price: number }[]; color: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={data} margin={{ top: 16, right: 12, left: 0, bottom: 0 }} accessibilityLayer={false}>
        <defs><linearGradient id="market-price-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.33} /><stop offset="100%" stopColor={color} stopOpacity={0.015} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="#2a2a2a" strokeDasharray="3 5" />
        <XAxis dataKey="time" tickLine={false} axisLine={{ stroke: '#2a2a2a' }} tick={{ fill: '#a0adc3', fontSize: 11 }} minTickGap={24} tickMargin={12} height={38} />
        <YAxis orientation="right" width={66} domain={['auto', 'auto']} tickCount={5} tickFormatter={(value: number) => money.format(value)} tickLine={false} axisLine={false} tick={{ fill: '#a0adc3', fontSize: 11 }} />
        <Tooltip formatter={(value) => [money.format(Number(value)), 'Price']} contentStyle={{ background: '#161616', borderColor: '#3a3a3a', borderRadius: 8, color: '#eef4ff' }} itemStyle={{ color: '#eef4ff' }} />
        <Area type="linear" dataKey="price" stroke={color} fill="url(#market-price-fill)" strokeWidth={2.4} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

import { useId, useState } from 'react';

const codes = [['+91', 'India', '🇮🇳'], ['+1', 'United States / Canada', '🇺🇸 🇨🇦'], ['+44', 'United Kingdom', '🇬🇧'], ['+971', 'United Arab Emirates', '🇦🇪'], ['+61', 'Australia', '🇦🇺'], ['+65', 'Singapore', '🇸🇬'], ['+60', 'Malaysia', '🇲🇾'], ['+977', 'Nepal', '🇳🇵'], ['+94', 'Sri Lanka', '🇱🇰'], ['+880', 'Bangladesh', '🇧🇩'], ['+92', 'Pakistan', '🇵🇰'], ['+49', 'Germany', '🇩🇪'], ['+33', 'France', '🇫🇷'], ['+81', 'Japan', '🇯🇵'], ['+64', 'New Zealand', '🇳🇿'], ['+966', 'Saudi Arabia', '🇸🇦'], ['+974', 'Qatar', '🇶🇦'], ['+968', 'Oman', '🇴🇲'], ['+973', 'Bahrain', '🇧🇭'], ['+965', 'Kuwait', '🇰🇼'], ['+27', 'South Africa', '🇿🇦']];
const detectCode = value => [...codes].sort((a, b) => b[0].length - a[0].length).find(([code]) => value.startsWith(code))?.[0];

export default function PhoneInput({ label = 'Mobile number', value = '', onChange, required = false }) {
  const id = useId();
  const [code, setCode] = useState(() => value.startsWith('+') ? detectCode(value) || 'other' : '+91');
  const number = code === 'other' ? value : value.startsWith(code) ? value.slice(code.length) : value;
  return <div className="phone-field"><label htmlFor={id}>{label}</label><div className="phone-controls"><div className="phone-code-select"><span aria-hidden="true">{code === 'other' ? 'Other' : code}</span><select aria-label={`${label} country code`} value={code} onChange={event => { const next = event.target.value; setCode(next); if (next === 'other') onChange(value.startsWith('+') ? value : number ? `+91${number}` : ''); else { const digits = code === 'other' ? '' : number.replace(/\D/g, ''); onChange(digits ? `${next}${digits}` : ''); } }}>
    {codes.map(([dial, country, flag]) => <option key={dial} value={dial}>{flag} {country} ({dial})</option>)}<option value="other">Other international code</option>
  </select></div><input id={id} type="tel" inputMode="tel" autoComplete="tel" required={required} value={number} placeholder={code === 'other' ? '+ country code and number' : 'Phone number'} onChange={event => { const input = event.target.value; if (code === 'other') onChange(input.replace(/(?!^)\+|[^\d+]/g, '')); else { const digits = input.replace(/\D/g, ''); onChange(digits ? `${code}${digits}` : ''); } }} /></div></div>;
}

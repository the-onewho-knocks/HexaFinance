import { APP_NAME } from '../../lib/constants'
import './brand-logo.css'

const logo = `${import.meta.env.BASE_URL}hexafinance-logo.png`

export function BrandLogo() {
  return (
    <span className="brand-logo" role="img" aria-label={APP_NAME}>
      <img src={logo} alt="" width={1344} height={756} />
      <img className="brand-logo-light-wordmark" src={logo} alt="" width={1344} height={756} />
    </span>
  )
}

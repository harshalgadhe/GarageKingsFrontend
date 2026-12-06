import Navigation from '../components/Navigation'
import VaultScrollJourney from '../components/VaultScrollJourney'
import TechnicalArchive from '../components/lookbook/TechnicalArchive'
import LookbookGallery from '../components/lookbook/LookbookGallery'
import CollectorStandardTrust from '../components/common/CollectorStandardTrust'
import Footer from '../components/Footer'

export default function About() {
  return (
    <div className="shop-page shop-floor min-h-[100svh] pt-16">
      <Navigation />
      <main>
        <VaultScrollJourney />
        <LookbookGallery />
        <TechnicalArchive />
        <CollectorStandardTrust />
      </main>
      <Footer />
    </div>
  )
}

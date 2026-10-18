import Brand from '../shared/Brand'
import Dialog from '../shared/Dialog'

export default function AboutDialog({ onClose }: { onClose: () => void }) {
  return <Dialog title="A little closer, together." onClose={onClose}><div className="about-content"><Brand />{import.meta.env.DEV && <p className="demo-disclaimer">This development community contains fictional groups and sample accounts in Tel Aviv.</p>}<p>Meet in public places. Keep personal addresses, payment information, and other sensitive details out of group chat.</p><p>Contact the group owner about membership or messages that concern you.</p></div></Dialog>
}
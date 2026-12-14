import { OverviewTab, ActivityTab, PropertiesTab, SubscriptionTab } from './UPTabsA'
import { MessagesTab, SecurityTab, NotesTab } from './UPTabsB'
import './UserProfile.css'

/**
 * Body of the Users page profile slide-over. One component per tab; every tab
 * loads its own real data from /admin/users/:id/* (see admin-userprofile.controller).
 *
 * Props: user (enriched user), tab (drawer tab id), go { navigate, showToast },
 *        act(actionId) -> page-level action handler, confirmDelete({...}) -> confirm dialog.
 */
const UserProfileTabs = ({ user, tab, go, act, confirmDelete }) => {
  if (!user) return null
  switch (tab) {
    case 'profile':
      return <OverviewTab user={user} act={act} />
    case 'activity':
      return <ActivityTab user={user} go={go} />
    case 'marketplace':
      return <PropertiesTab user={user} go={go} act={act} />
    case 'subscription':
      return <SubscriptionTab user={user} go={go} act={act} />
    case 'comms':
      return <MessagesTab user={user} go={go} act={act} />
    case 'security':
      return <SecurityTab user={user} act={act} />
    case 'notes':
      return <NotesTab user={user} go={go} confirmDelete={confirmDelete} />
    default:
      return null
  }
}

export default UserProfileTabs

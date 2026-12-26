import { createContext, useContext } from 'react'

// logged in user details, used in all pages
export const Session = createContext(null)
export const useSession = () => useContext(Session)

import { useEffect } from 'react'
import { useAuth } from '../store/auth.js'

export default function AuthBootstrap() {
  useEffect(() => {
    useAuth.getState().init()
  }, [])
  return null
}
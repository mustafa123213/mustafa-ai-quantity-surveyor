import { describe, expect, it } from 'vitest'
import { parseWorkspace } from './workspace'

describe('parseWorkspace', () => {
  it('accepts a valid local workspace', () => {
    const workspace = {
      projects: [],
      quantities: [],
    }

    expect(parseWorkspace(workspace)).toEqual(workspace)
  })

  it('rejects malformed projects and quantities', () => {
    expect(() => parseWorkspace({ projects: [{}], quantities: [] })).toThrow('invalid')
    expect(() => parseWorkspace({ projects: [], quantities: [{}] })).toThrow('invalid')
  })

  it('rejects missing top-level data', () => {
    expect(() => parseWorkspace(null)).toThrow('invalid')
    expect(() => parseWorkspace({ projects: [] })).toThrow('invalid')
  })
})
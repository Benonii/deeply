import type { CodeReferencePack } from '../../courseSchema';

export const convexCodeReferences: Record<string, CodeReferencePack> = {
  'client.useQuery': {
    id: 'client.useQuery',
    title: 'useQuery: the React entry point',
    repo: 'get-convex/convex-js',
    path: 'src/react/client.ts',
    startLine: 922,
    endLine: 955,
    symbol: 'useQuery',
    lang: 'ts',
    summary:
      'Turns a function reference + args into a single-entry query request and returns its current value (or undefined while loading).',
    explain:
      "useQuery is a thin wrapper: it builds a one-element request map and delegates to useQueries. The args are memoized by their Convex-JSON string, so a new-but-equal args object on every render does not resubscribe. 'skip' produces an empty request map, which unsubscribes. If the server returned an error for this query, the error is thrown during render so an error boundary catches it.",
    notes: [
      {
        line: 945,
        text: 'Dedupe by value, not identity: equal args never trigger a resubscribe.'
      },
      {
        line: 948,
        text: 'All real work happens in useQueries.'
      },
      {
        line: 952,
        text: 'A QueryFailed modification surfaces here as a thrown Error.'
      }
    ],
    code: 'export function useQuery<\n  Query extends FunctionReference<"query"> | FunctionReference_future<"query">,\n>(\n  query: Query,\n  ...args: OptionalRestArgsOrSkip<Query>\n): FunctionReturnType<Query> | undefined {\n  const skip = args[0] === "skip";\n  const argsObject = args[0] === "skip" ? {} : parseArgs(args[0]);\n  const queryReference =\n    typeof query === "string"\n      ? makeFunctionReference<"query", any, any>(query)\n      : query;\n\n  const queryName = getFunctionName(queryReference);\n\n  const queries = useMemo(\n    () =>\n      skip\n        ? ({} as RequestForQueries)\n        : { query: { query: queryReference, args: argsObject } },\n    // Stringify args so args that are semantically the same don\'t trigger a\n    // rerender. Saves developers from adding `useMemo` on every args usage.\n    // eslint-disable-next-line react-hooks/exhaustive-deps\n    [JSON.stringify(convexToJson(argsObject)), queryName, skip],\n  );\n\n  const results = useQueries(queries);\n  const result = results["query"];\n\n  if (result instanceof Error) {\n    throw result;\n  }\n  return result;\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.useQueries': {
    id: 'client.useQueries',
    title: 'useQueries: React ↔ client bridge',
    repo: 'get-convex/convex-js',
    path: 'src/react/use_queries.ts',
    startLine: 62,
    endLine: 127,
    symbol: 'useQueries / useQueriesHelper',
    lang: 'ts',
    summary:
      'Creates a QueriesObserver that holds Watch objects for each query and exposes them to React through useSubscription.',
    explain:
      "This is where React state meets the Convex client. A QueriesObserver owns one Watch per query (created via convex.watchQuery). useSubscription gets two functions: getCurrentValue reads the latest local results synchronously from the client's store, and subscribe registers a callback that the client invokes when a Transition touches one of these queries. React state is just a cache of getCurrentValue(); Convex's client store is the source of truth.",
    notes: [
      {
        line: 90,
        text: 'Each query becomes a Watch on the ConvexReactClient.'
      },
      {
        line: 104,
        text: 'One observer per component instance, kept across renders.'
      },
      {
        line: 116,
        text: "Synchronous read of the client's current (optimistic-layered) results."
      },
      {
        line: 126,
        text: 'Hands off to the generic external-store hook.'
      }
    ],
    code: 'export function useQueries(\n  queries: RequestForQueriesCompat,\n): Record<string, any | undefined | Error> {\n// …\n  const createWatch = useMemo(() => {\n    return (\n      query: FunctionReference<"query"> | FunctionReference_future<"query">,\n      args: Record<string, Value>,\n      {\n        journal,\n        paginationOptions,\n      }: {\n        journal?: QueryJournal;\n        paginationOptions?: SubscribeToPaginatedQueryOptions;\n      },\n    ) => {\n      if (paginationOptions) {\n        return convex.watchPaginatedQuery(query, args, paginationOptions);\n      } else {\n        return convex.watchQuery(query, args, journal ? { journal } : {});\n      }\n    };\n  }, [convex]);\n  return useQueriesHelper(queries, createWatch);\n}\n\n/**\n * Internal version of `useQueries` that is exported for testing.\n */\nexport function useQueriesHelper(\n  queries: RequestForQueriesCompat,\n  createWatch: CreateWatch,\n): Record<string, any | undefined | Error> {\n  const [observer] = useState(() => new QueriesObserver(createWatch));\n\n  if (observer.createWatch !== createWatch) {\n    observer.setCreateWatch(createWatch);\n  }\n\n  // Unsubscribe from all queries on unmount.\n  useEffect(() => () => observer.destroy(), [observer]);\n\n  const subscription = useMemo(\n    () => ({\n      getCurrentValue: () => {\n        return observer.getLocalResults(queries);\n      },\n      subscribe: (callback: () => void) => {\n        observer.setQueries(queries);\n        return observer.subscribe(callback);\n      },\n    }),\n    [observer, queries],\n  );\n\n  return useSubscription(subscription);\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.useSubscription': {
    id: 'client.useSubscription',
    title: 'useSubscription: how React re-renders',
    repo: 'get-convex/convex-js',
    path: 'src/react/use_subscription.ts',
    startLine: 41,
    endLine: 140,
    symbol: 'useSubscription',
    lang: 'ts',
    summary:
      'A small external-store hook: stores the current value in React state and calls setState when the client says something changed.',
    explain:
      'This is the actual re-render mechanism. The value lives in useState; subscribe is attached in a passive effect; when the Convex client fires the callback after applying a Transition, checkForUpdates calls getCurrentValue() and setState only if the value object changed (reference equality). Because the client swaps in a new result object only for queries whose result changed, unchanged queries bail out without rendering.',
    notes: [
      {
        line: 56,
        text: "React's copy of the query value."
      },
      {
        line: 117,
        text: 'Read the client store, not the network.'
      },
      {
        line: 118,
        text: 'Reference equality: no change, no render.'
      },
      {
        line: 125,
        text: 'Callback registered with ConvexReactClient listeners.'
      }
    ],
    code: "export function useSubscription<Value>({\n  // (Synchronously) returns the current value of our subscription.\n  getCurrentValue,\n\n  // This function is passed an event handler to attach to the subscription.\n  // It should return an unsubscribe function that removes the handler.\n  subscribe,\n}: {\n  getCurrentValue: () => Value;\n  subscribe: (callback: () => void) => () => void;\n}): Value {\n  // Read the current value from our subscription.\n  // When this value changes, we'll schedule an update with React.\n  // It's important to also store the hook params so that we can check for staleness.\n  // (See the comment in checkForUpdates() below for more info.)\n  const [state, setState] = useState(() => ({\n    getCurrentValue,\n    subscribe,\n    value: getCurrentValue(),\n  }));\n\n  let valueToReturn = state.value;\n// …\n  useEffect(() => {\n    let didUnsubscribe = false;\n\n    const checkForUpdates = () => {\n      // It's possible that this callback will be invoked even after being unsubscribed,\n      // if it's removed as a result of a subscription event/update.\n      // In this case, React will log a DEV warning about an update from an unmounted component.\n      // We can avoid triggering that warning with this check.\n      if (didUnsubscribe) {\n        return;\n      }\n\n      setState((prevState) => {\n        // Ignore values from stale sources!\n        // Since we subscribe an unsubscribe in a passive effect,\n        // it's possible that this callback will be invoked for a stale (previous) subscription.\n        // This check avoids scheduling an update for that stale subscription.\n        if (\n          prevState.getCurrentValue !== getCurrentValue ||\n          prevState.subscribe !== subscribe\n        ) {\n          return prevState;\n        }\n\n        // Some subscriptions will auto-invoke the handler, even if the value hasn't changed.\n        // If the value hasn't changed, no update is needed.\n        // Return state as-is so React can bail out and avoid an unnecessary render.\n        const value = getCurrentValue();\n        if (prevState.value === value) {\n          return prevState;\n        }\n\n        return { ...prevState, value };\n      });\n    };\n    const unsubscribe = subscribe(checkForUpdates);\n\n    // Because we're subscribing in a passive effect,\n    // it's possible that an update has occurred between render and our effect handler.\n    // Check for this and schedule an update if work has occurred.\n    checkForUpdates();\n\n    return () => {\n      didUnsubscribe = true;\n      unsubscribe();\n    };\n  }, [getCurrentValue, subscribe]);\n\n  // Return the current value for our caller to use while rendering.\n  return valueToReturn;\n}",
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.reactClient': {
    id: 'client.reactClient',
    title: 'ConvexReactClient: listeners per query token',
    repo: 'get-convex/convex-js',
    path: 'src/react/client.ts',
    startLine: 395,
    endLine: 812,
    symbol: 'ConvexReactClient.watchQuery / transition',
    lang: 'ts',
    summary:
      'Lazily creates the BaseConvexClient, maps query tokens to React listener callbacks, and fans out transitions to them.',
    explain:
      "ConvexReactClient is the React-facing adapter. watchQuery().onUpdate calls BaseConvexClient.subscribe (which may send a ModifyQuerySet) and stores the callback under the query token (canonical path + serialized args). When the base client reports changed tokens after a Transition, transition() invokes exactly those callbacks. Unsubscribing removes the listener and decrements the base client's refcount, which may send a Remove.",
    notes: [
      {
        line: 401,
        text: 'Created lazily so SSR never opens a WebSocket.'
      },
      {
        line: 510,
        text: 'Ask the sync layer to add (or refcount) this query.'
      },
      {
        line: 520,
        text: 'Listeners are keyed by query token, so duplicates share one subscription.'
      },
      {
        line: 805,
        text: 'Only listeners for changed tokens are notified.'
      }
    ],
    code: '    if (this.cachedSync) {\n      return this.cachedSync;\n    }\n    // BaseConvexClient and paginated query client are always created together.\n    this.cachedSync =\n      this.options.baseClient ??\n      new BaseConvexClient(\n        this.address,\n        () => {}, // Use the PaginatedQueryClient\'s transition instead.\n        this.options,\n      );\n    if (this.adminAuth) {\n      this.cachedSync.setAdminAuth(this.adminAuth, this.fakeUserIdentity);\n    }\n    this.cachedPaginatedQueryClient = new PaginatedQueryClient(\n      this.cachedSync,\n      (transition) => this.handleTransition(transition),\n    );\n    return this.cachedSync;\n// …\n  watchQuery<\n    Query extends\n      | FunctionReference<"query">\n      | FunctionReference_future<"query">,\n  >(\n    query: Query,\n    ...argsAndOptions: ArgsAndOptions<Query, WatchQueryOptions>\n  ): Watch<FunctionReturnType<Query>> {\n    const [args, options] = argsAndOptions;\n    const name = getFunctionName(query);\n\n    return {\n      onUpdate: (callback) => {\n        const { queryToken, unsubscribe } = this.sync.subscribe(\n          name as string,\n          args,\n          options,\n        );\n\n        const currentListeners = this.listeners.get(queryToken);\n        if (currentListeners !== undefined) {\n          currentListeners.add(callback);\n        } else {\n          this.listeners.set(queryToken, new Set([callback]));\n        }\n\n        return () => {\n          if (this.closed) {\n            return;\n          }\n\n          const currentListeners = this.listeners.get(queryToken)!;\n          currentListeners.delete(callback);\n          if (currentListeners.size === 0) {\n            this.listeners.delete(queryToken);\n          }\n          unsubscribe();\n        };\n      },\n// …\n  private handleTransition(transition: ExtendedTransition) {\n    const simple = transition.queries.map((q) => q.token);\n    const paginated = transition.paginatedQueries.map((q) => q.token);\n    this.transition([...simple, ...paginated]);\n  }\n\n  private transition(updatedQueries: (QueryToken | PaginatedQueryToken)[]) {\n    for (const queryToken of updatedQueries) {\n      const callbacks = this.listeners.get(queryToken);\n      if (callbacks) {\n        for (const callback of callbacks) {\n          callback();\n        }\n      }\n    }\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.base': {
    id: 'client.base',
    title: 'BaseConvexClient: handling server messages',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/client.ts',
    startLine: 466,
    endLine: 512,
    symbol: 'BaseConvexClient onMessage',
    lang: 'ts',
    summary:
      'The dispatch point for every server message: Transition, MutationResponse, ActionResponse, AuthError, FatalError.',
    explain:
      'On a Transition the order matters: auth bookkeeping, then RemoteQuerySet applies the diff and advances its version, then completed mutations whose commit ts is ≤ the new query timestamp are resolved, then React is notified. A successful MutationResponse does not resolve the promise; it only records the commit ts. Only a later Transition at or past that ts completes it. That ordering is what gives you read-your-writes.',
    notes: [
      {
        line: 470,
        text: 'Apply QueryUpdated/Failed/Removed and adopt endVersion.'
      },
      {
        line: 472,
        text: 'Resolve mutations whose ts ≤ the new timestamp.'
      },
      {
        line: 483,
        text: "MutationResponse: remember ts, don't resolve yet (unless failed)."
      },
      {
        line: 506,
        text: 'FatalError kills the connection.'
      }
    ],
    code: '          switch (serverMessage.type) {\n            case "Transition": {\n              this.observedTimestamp(serverMessage.endVersion.ts);\n              this.authenticationManager.onTransition(serverMessage);\n              this.remoteQuerySet.transition(serverMessage);\n              this.state.transition(serverMessage);\n              const completedRequests = this.requestManager.removeCompleted(\n                this.remoteQuerySet.timestamp(),\n              );\n              this.notifyOnQueryResultChanges(completedRequests);\n              break;\n            }\n            case "MutationResponse": {\n              if (serverMessage.success) {\n                this.observedTimestamp(serverMessage.ts);\n              }\n              const completedMutationInfo =\n                this.requestManager.onResponse(serverMessage);\n              if (completedMutationInfo !== null) {\n                this.notifyOnQueryResultChanges(\n                  new Map([\n                    [\n                      completedMutationInfo.requestId,\n                      completedMutationInfo.result,\n                    ],\n                  ]),\n                );\n              }\n              break;\n            }\n            case "ActionResponse": {\n              this.requestManager.onResponse(serverMessage);\n              break;\n            }\n            case "AuthError": {\n              this.authenticationManager.onAuthError(serverMessage);\n              break;\n            }\n            case "FatalError": {\n              const error = logFatalError(this.logger, serverMessage.error);\n              void this.webSocketManager.terminate();\n              throw error;\n            }\n            default: {\n              serverMessage satisfies never;\n            }\n          }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.notifyQueryResults': {
    id: 'client.notifyQueryResults',
    title: 'notifyOnQueryResultChanges: layering optimistic updates',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/client.ts',
    startLine: 566,
    endLine: 622,
    symbol: 'notifyOnQueryResultChanges',
    lang: 'ts',
    summary:
      "Rebuilds visible query results from the server's results plus the remaining optimistic updates and reports which tokens changed.",
    explain:
      "After every Transition the client recomputes what the UI should see: take the server's result for every query, drop optimistic updates belonging to mutations that are now reflected in server data, replay the rest on top, and diff. The changed tokens are emitted as one transition to the React layer, so all affected components update from the same snapshot.",
    notes: [
      {
        line: 570,
        text: 'Authoritative server results at one timestamp.'
      },
      {
        line: 591,
        text: 'Drop completed optimistic layers, replay the rest.'
      },
      {
        line: 608,
        text: 'Mutations now visible in server data.'
      }
    ],
    code: "  private notifyOnQueryResultChanges(\n    completedRequests: Map<RequestId, FunctionResult>,\n  ) {\n    const remoteQueryResults: Map<QueryId, FunctionResult> =\n      this.remoteQuerySet.remoteQueryResults();\n    const queryTokenToValue: QueryResultsMap = new Map();\n    for (const [queryId, result] of remoteQueryResults) {\n      const queryToken = this.state.queryToken(queryId);\n      // It's possible that we've already unsubscribed to this query but\n      // the server hasn't learned about that yet. If so, ignore this one.\n\n      if (queryToken !== null) {\n        const query = {\n          result,\n          udfPath: this.state.queryPath(queryId)!,\n          args: this.state.queryArgs(queryId)!,\n        };\n        queryTokenToValue.set(queryToken, query);\n      }\n    }\n\n    // Query tokens that are new (because of new server results or new local optimistic updates)\n    // or differ from old values (because of changes from local optimistic updates or new results\n    // from the server).\n    const changedQueryTokens =\n      this.optimisticQueryResults.ingestQueryResultsFromServer(\n        queryTokenToValue,\n        new Set(completedRequests.keys()),\n      );\n\n    this.handleTransition({\n      queries: changedQueryTokens.map((token) => {\n        const optimisticResult =\n          this.optimisticQueryResults.rawQueryResult(token);\n        return {\n          token,\n          modification: {\n            kind: \"Updated\" as const,\n            result: optimisticResult,\n          },\n        };\n      }),\n      reflectedMutations: Array.from(completedRequests).map(\n        ([requestId, result]) => ({\n          requestId,\n          result,\n        }),\n      ),\n      timestamp: this.remoteQuerySet.timestamp(),\n    });\n  }\n\n  private handleTransition(transition: Transition) {\n    for (const fn of this._onTransitionFns.values()) {\n      fn(transition);\n    }\n  }",
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.subscribe': {
    id: 'client.subscribe',
    title: 'BaseConvexClient.subscribe',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/client.ts',
    startLine: 709,
    endLine: 733,
    symbol: 'subscribe',
    lang: 'ts',
    summary: 'Registers a query in the local query set and sends the resulting ModifyQuerySet over the socket.',
    explain:
      'LocalSyncState decides whether this is a new query (returns a modification) or a duplicate (refcount only, modification null). Note there is no explicit batching here: each new query produces its own ModifyQuerySet immediately unless the socket is paused (e.g. waiting for auth), in which case modifications are queued and coalesced on resume.',
    notes: [
      {
        line: 716,
        text: 'Local bookkeeping: query id, refcount, versions.'
      },
      {
        line: 722,
        text: 'Duplicate subscriptions send nothing.'
      },
      {
        line: 728,
        text: 'Last subscriber leaving produces a Remove.'
      }
    ],
    code: '  subscribe(\n    name: string,\n    args?: Record<string, Value>,\n    options?: SubscribeOptions,\n  ): { queryToken: QueryToken; unsubscribe: () => void } {\n    const argsObject = parseArgs(args);\n\n    const { modification, queryToken, unsubscribe } = this.state.subscribe(\n      name,\n      argsObject,\n      options?.journal,\n      options?.componentPath,\n    );\n    if (modification !== null) {\n      this.webSocketManager.sendMessage(modification);\n    }\n    return {\n      queryToken,\n      unsubscribe: () => {\n        const modification = unsubscribe();\n        if (modification) {\n          this.webSocketManager.sendMessage(modification);\n        }\n      },\n    };',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.localState': {
    id: 'client.localState',
    title: 'LocalSyncState.subscribe: query ids and querySet versions',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/local_state.ts',
    startLine: 88,
    endLine: 153,
    symbol: 'LocalSyncState.subscribe',
    lang: 'ts',
    summary:
      'Assigns query ids, refcounts duplicate subscriptions and builds ModifyQuerySet messages with base/new querySet versions.',
    explain:
      "The query token is the canonical udf path plus serialized args; equal tokens share one query id. A new query bumps the querySet version and produces {baseVersion, newVersion, modifications:[Add]}. The server applies modifications only if baseVersion matches what it has, which keeps both sides' view of the query set in lockstep. This querySet number is the 'qs' part of StateVersion.",
    notes: [
      {
        line: 99,
        text: 'Identity of a subscription = path + args.'
      },
      {
        line: 104,
        text: 'Second useQuery with same args: no network traffic.'
      },
      {
        line: 124,
        text: 'querySet version increments per change.'
      },
      {
        line: 142,
        text: "The message the server's sync worker consumes."
      }
    ],
    code: '  subscribe(\n    udfPath: string,\n    args: Record<string, Value>,\n    journal?: QueryJournal | undefined,\n    componentPath?: string | undefined,\n  ): {\n    queryToken: QueryToken;\n    modification: QuerySetModification | null;\n    unsubscribe: () => QuerySetModification | null;\n  } {\n    const canonicalizedUdfPath = canonicalizeUdfPath(udfPath);\n    const queryToken = serializePathAndArgs(canonicalizedUdfPath, args);\n\n    const existingEntry = this.querySet.get(queryToken);\n\n    if (existingEntry !== undefined) {\n      existingEntry.numSubscribers += 1;\n      return {\n        queryToken,\n        modification: null,\n        unsubscribe: () => this.removeSubscriber(queryToken),\n      };\n    } else {\n      const queryId = this.nextQueryId++;\n      const query: LocalQuery = {\n        id: queryId,\n        canonicalizedUdfPath,\n        args,\n        numSubscribers: 1,\n        journal,\n        componentPath,\n      };\n      this.querySet.set(queryToken, query);\n      this.queryIdToToken.set(queryId, queryToken);\n\n      const baseVersion = this.querySetVersion;\n      const newVersion = this.querySetVersion + 1;\n\n      const add: AddQuery = {\n        type: "Add",\n        queryId,\n        udfPath: canonicalizedUdfPath,\n        args: [convexToJson(args)],\n        journal,\n        componentPath,\n      };\n\n      if (this.paused) {\n        this.pendingQuerySetModifications.set(queryId, add);\n      } else {\n        this.querySetVersion = newVersion;\n      }\n\n      const modification: QuerySetModification = {\n        type: "ModifyQuerySet",\n        baseVersion,\n        newVersion,\n        modifications: [add],\n      };\n      return {\n        queryToken,\n        modification,\n        unsubscribe: () => this.removeSubscriber(queryToken),\n      };\n    }\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.remoteQuerySet': {
    id: 'client.remoteQuerySet',
    title: 'RemoteQuerySet.transition: applying a Transition',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/remote_query_set.ts',
    startLine: 30,
    endLine: 95,
    symbol: 'RemoteQuerySet.transition',
    lang: 'ts',
    summary:
      "Checks the Transition's startVersion against the client's current version, applies each modification, then adopts endVersion.",
    explain:
      "This is the client half of the versioned sync protocol. A Transition is a diff from one StateVersion {querySet, ts, identity} to another; if startVersion doesn't equal what the client holds, the client throws (and reconnects) rather than applying a diff to the wrong base. All modifications in one Transition are applied together, then version.ts becomes the single timestamp every query result is now consistent at.",
    notes: [
      {
        line: 33,
        text: 'Diffs must apply to the exact base version.'
      },
      {
        line: 43,
        text: 'New result value for a query id.'
      },
      {
        line: 58,
        text: 'The query threw; stored as an error result.'
      },
      {
        line: 86,
        text: 'All queries now reflect this one timestamp.'
      }
    ],
    code: '  transition(transition: Transition): void {\n    const start = transition.startVersion;\n    if (\n      this.version.querySet !== start.querySet ||\n      this.version.ts.notEquals(start.ts) ||\n      this.version.identity !== start.identity\n    ) {\n      throw new Error(\n        `Invalid start version: ${start.ts.toString()}:${start.querySet}:${start.identity}, transitioning from ${this.version.ts.toString()}:${this.version.querySet}:${this.version.identity}`,\n      );\n    }\n    for (const modification of transition.modifications) {\n      switch (modification.type) {\n        case "QueryUpdated": {\n          const queryPath = this.queryPath(modification.queryId);\n          if (queryPath) {\n            for (const line of modification.logLines) {\n              logForFunction(this.logger, "info", "query", queryPath, line);\n            }\n          }\n          const value = jsonToConvex(modification.value ?? null);\n          this.remoteQuerySet.set(modification.queryId, {\n            success: true,\n            value,\n            logLines: modification.logLines,\n          });\n          break;\n        }\n        case "QueryFailed": {\n          const queryPath = this.queryPath(modification.queryId);\n          if (queryPath) {\n            for (const line of modification.logLines) {\n              logForFunction(this.logger, "info", "query", queryPath, line);\n            }\n          }\n          const { errorData } = modification;\n          this.remoteQuerySet.set(modification.queryId, {\n            success: false,\n            errorMessage: modification.errorMessage,\n            errorData:\n              errorData !== undefined ? jsonToConvex(errorData) : undefined,\n            logLines: modification.logLines,\n          });\n          break;\n        }\n        case "QueryRemoved": {\n          this.remoteQuerySet.delete(modification.queryId);\n          break;\n        }\n        default: {\n          // Enforce that the switch-case is exhaustive.\n          modification satisfies never;\n          throw new Error(`Invalid modification ${(modification as any).type}`);\n        }\n      }\n    }\n    this.version = transition.endVersion;\n  }\n\n  remoteQueryResults(): Map<QueryId, FunctionResult> {\n    return this.remoteQuerySet;\n  }\n\n  timestamp(): Long {\n    return this.version.ts;\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.requestManager': {
    id: 'client.requestManager',
    title: 'RequestManager: read-your-writes',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/request_manager.ts',
    startLine: 124,
    endLine: 191,
    symbol: 'RequestManager.onResponse / removeCompleted',
    lang: 'ts',
    summary:
      "Tracks in-flight mutations and actions; holds successful mutations as 'Completed' until a Transition reaches their commit timestamp.",
    explain:
      "When MutationResponse arrives with success, the promise is not resolved; the request is marked Completed with its commit ts. removeCompleted(ts) runs on every Transition and resolves all completed mutations whose ts ≤ the query set's new timestamp. So when `await mutation()` returns, every useQuery is already showing a database state that includes that write. Failures and actions resolve immediately since they have no reflected writes to wait for.",
    notes: [
      {
        line: 141,
        text: 'Actions and failed mutations resolve right away.'
      },
      {
        line: 156,
        text: 'The read-your-writes rule, in the source.'
      },
      {
        line: 173,
        text: 'Resolve once queries have caught up to the commit ts.'
      }
    ],
    code: '      const errorMessage = response.result as string;\n      const { errorData } = response;\n      logForFunction(this.logger, "error", udfType, udfPath, errorMessage);\n      result = {\n        success: false,\n        errorMessage,\n        errorData:\n          errorData !== undefined ? jsonToConvex(errorData) : undefined,\n        logLines: response.logLines,\n      };\n      onResolve = () => status.onResult(result);\n    }\n\n    // We can resolve Mutation failures immediately since they don\'t have any\n    // side effects. Actions are intentionally decoupled from\n    // queries/mutations here on the sync protocol since they have different\n    // guarantees.\n    if (response.type === "ActionResponse" || !response.success) {\n      onResolve();\n      this.inflightRequests.delete(response.requestId);\n      this.requestsOlderThanRestart.delete(response.requestId);\n\n      if (requestInfo.message.type === "Action") {\n        this.inflightActionsCount--;\n      } else if (requestInfo.message.type === "Mutation") {\n        this.inflightMutationsCount--;\n      }\n\n      this.markConnectionStateDirty();\n      return { requestId: response.requestId, result };\n    }\n\n    // We have to wait to resolve the request promise until after we transition\n    // past this timestamp so clients can read their own writes.\n    requestInfo.status = {\n      status: "Completed",\n      result,\n      ts: response.ts,\n      onResolve,\n    };\n\n    return null;\n  }\n\n  // Remove and returns completed requests.\n  removeCompleted(ts: Long): Map<RequestId, FunctionResult> {\n    const completeRequests: Map<RequestId, FunctionResult> = new Map();\n    for (const [requestId, requestInfo] of this.inflightRequests.entries()) {\n      const status = requestInfo.status;\n      if (status.status === "Completed" && status.ts.lessThanOrEqual(ts)) {\n        status.onResolve();\n        completeRequests.set(requestId, status.result);\n\n        if (requestInfo.message.type === "Mutation") {\n          this.inflightMutationsCount--;\n        } else if (requestInfo.message.type === "Action") {\n          this.inflightActionsCount--;\n        }\n\n        this.inflightRequests.delete(requestId);\n        this.requestsOlderThanRestart.delete(requestId);\n      }\n    }\n    if (completeRequests.size > 0) {\n      this.markConnectionStateDirty();\n    }\n    return completeRequests;\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.mutationOrdering': {
    id: 'client.mutationOrdering',
    title: 'RequestManager.restart: replaying mutations on reconnect',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/request_manager.ts',
    startLine: 193,
    endLine: 230,
    symbol: 'RequestManager.restart',
    lang: 'ts',
    summary: 'On reconnect, resends every in-flight mutation (in requestId order) but fails in-flight actions.',
    explain:
      "Mutations from one client travel over one ordered WebSocket, numbered by requestId, and the server runs a session's mutations in that order. After a reconnect the client resends them all, even ones already completed, which the source justifies as safe because mutations are idempotent: the backend recognizes a resent (session, requestId) and does not apply it twice, and resending a completed one just makes the server transition the client past its commit ts. Actions can't be safely retried (they may have had external side effects), so they are failed with 'Connection lost while action was in flight'.",
    notes: [
      {
        line: 202,
        text: 'Mutations are resent, including completed ones.'
      },
      {
        line: 212,
        text: 'Why actions are at-most-once.'
      },
      {
        line: 223,
        text: "The error you'll see on flaky networks."
      }
    ],
    code: '  restart(): ClientMessage[] {\n    // When we reconnect to the backend, re-request all requests that are safe\n    // to be resend.\n\n    this.requestsOlderThanRestart = new Set(this.inflightRequests.keys());\n    const allMessages = [];\n    for (const [requestId, value] of this.inflightRequests) {\n      if (value.status.status === "NotSent") {\n        value.status.status = "Requested";\n        allMessages.push(value.message);\n        continue;\n      }\n\n      if (value.message.type === "Mutation") {\n        // This includes ones that have already been completed because we still\n        // want to tell the backend to transition the client past the completed\n        // timestamp. This is safe since mutations are idempotent.\n        allMessages.push(value.message);\n      } else if (value.message.type === "Action") {\n        // Unlike mutations, actions are not idempotent. When we reconnect to the\n        // backend, we don\'t know if it is safe to resend in-flight actions, so we\n        // cancel them and consider them failed.\n        this.inflightRequests.delete(requestId);\n        this.requestsOlderThanRestart.delete(requestId);\n        this.inflightActionsCount--;\n        if (value.status.status === "Completed") {\n          throw new Error("Action should never be in \'Completed\' state");\n        }\n        value.status.onResult({\n          success: false,\n          errorMessage: "Connection lost while action was in flight",\n          logLines: [],\n        });\n      }\n    }\n    this.markConnectionStateDirty();\n    return allMessages;\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.enqueueMutation': {
    id: 'client.enqueueMutation',
    title: 'enqueueMutation: optimistic update + send',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/client.ts',
    startLine: 917,
    endLine: 988,
    symbol: 'BaseConvexClient.enqueueMutation',
    lang: 'ts',
    summary:
      'Allocates a requestId, applies the optimistic update locally, notifies React, then sends the Mutation message.',
    explain:
      "Optimistic updates run synchronously before the message is even sent, so the UI changes in the same tick as the click. The update is recorded against the requestId; it stays applied (and is replayed on top of each new server result) until the mutation's commit is reflected in a Transition, at which point it is dropped and the server data takes over.",
    notes: [
      {
        line: 925,
        text: 'Monotonic per-client request ids give ordering.'
      },
      {
        line: 944,
        text: 'Layer the local change on current results.'
      },
      {
        line: 975,
        text: 'Wire message to the sync worker.'
      },
      {
        line: 982,
        text: 'Promise resolves later, after read-your-writes.'
      }
    ],
    code: '  enqueueMutation(\n    udfPath: string,\n    args?: Record<string, Value>,\n    options?: MutationOptions,\n    componentPath?: string,\n  ): { requestId: RequestId; mutationPromise: Promise<FunctionResult> } {\n    const mutationArgs = parseArgs(args);\n    this.tryReportLongDisconnect();\n    const requestId = this.nextRequestId;\n    this._nextRequestId++;\n\n    if (options !== undefined) {\n      const optimisticUpdate = options.optimisticUpdate;\n      if (optimisticUpdate !== undefined) {\n        const wrappedUpdate = (localQueryStore: OptimisticLocalStore) => {\n          const result: unknown = optimisticUpdate(\n            localQueryStore,\n            mutationArgs,\n          );\n          if (result instanceof Promise) {\n            this.logger.warn(\n              "Optimistic update handler returned a Promise. Optimistic updates should be synchronous.",\n            );\n          }\n        };\n\n        const changedQueryTokens =\n          this.optimisticQueryResults.applyOptimisticUpdate(\n            wrappedUpdate,\n            requestId,\n          );\n\n        const changedQueries = changedQueryTokens.map((token) => {\n          const localResult = this.localQueryResultByToken(token);\n          return {\n            token,\n            modification: {\n              kind: "Updated" as const,\n              result:\n                localResult === undefined\n                  ? undefined\n                  : {\n                      success: true as const,\n                      value: localResult,\n                      logLines: [],\n                    },\n            },\n          };\n        });\n        this.handleTransition({\n          queries: changedQueries,\n          reflectedMutations: [],\n          timestamp: this.remoteQuerySet.timestamp(),\n        });\n      }\n    }\n\n    const message: MutationRequest = {\n      type: "Mutation",\n      requestId,\n      udfPath,\n      componentPath,\n      args: [convexToJson(mutationArgs)],\n    };\n    const mightBeSent = this.webSocketManager.sendMessage(message);\n    const mutationPromise = this.requestManager.request(message, mightBeSent);\n    return {\n      requestId,\n      mutationPromise,\n    };\n  }\n',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.optimistic': {
    id: 'client.optimistic',
    title: 'OptimisticQueryResults: the optimistic layer stack',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/optimistic_updates_impl.ts',
    startLine: 160,
    endLine: 215,
    symbol: 'OptimisticQueryResults',
    lang: 'ts',
    summary: 'Keeps a list of pending optimistic updates and replays them over fresh server results.',
    explain:
      "There is no 'rollback' code: rollback falls out of recomputation. Each time server results arrive, the store starts from the server's values, filters out updates whose mutations completed, and re-runs the remaining update functions in order. If a mutation failed, its update is simply dropped and the next recomputation no longer includes it. That is why optimistic updates must be pure functions of the local store.",
    notes: [
      {
        line: 177,
        text: "Completed (or failed) mutations' layers are discarded."
      },
      {
        line: 181,
        text: 'Start from authoritative server state.'
      },
      {
        line: 184,
        text: 'Replay remaining layers in order.'
      },
      {
        line: 192,
        text: 'Shallow diff decides which components re-render.'
      }
    ],
    code: 'export class OptimisticQueryResults {\n  private queryResults: QueryResultsMap;\n  private optimisticUpdates: OptimisticUpdateAndId[];\n\n  constructor() {\n    this.queryResults = new Map();\n    this.optimisticUpdates = [];\n  }\n\n  /**\n   * Apply all optimistic updates on top of server query results\n   */\n  ingestQueryResultsFromServer(\n    serverQueryResults: QueryResultsMap,\n    optimisticUpdatesToDrop: Set<RequestId>,\n  ): ChangedQueries {\n    this.optimisticUpdates = this.optimisticUpdates.filter((updateAndId) => {\n      return !optimisticUpdatesToDrop.has(updateAndId.mutationId);\n    });\n\n    const oldQueryResults = this.queryResults;\n    this.queryResults = new Map(serverQueryResults);\n    const localStore = new OptimisticLocalStoreImpl(this.queryResults);\n    for (const updateAndId of this.optimisticUpdates) {\n      updateAndId.update(localStore);\n    }\n\n    // To find the changed queries, just do a shallow comparison\n    // TODO(CX-733): Change this so we avoid unnecessary rerenders\n    const changedQueries: ChangedQueries = [];\n    for (const [queryToken, query] of this.queryResults) {\n      const oldQuery = oldQueryResults.get(queryToken);\n      if (oldQuery === undefined || oldQuery.result !== query.result) {\n        changedQueries.push(queryToken);\n      }\n    }\n\n    return changedQueries;\n  }\n\n  applyOptimisticUpdate(\n    update: WrappedOptimisticUpdate,\n    mutationId: RequestId,\n  ): ChangedQueries {\n    // Apply the update to our store\n    this.optimisticUpdates.push({\n      update,\n      mutationId,\n    });\n    const localStore = new OptimisticLocalStoreImpl(this.queryResults);\n    update(localStore);\n\n    // Notify about any query results that changed\n    // TODO(CX-733): Change this so we avoid unnecessary rerenders\n    return localStore.modifiedQueries;\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.websocket': {
    id: 'client.websocket',
    title: 'WebSocketManager: frames, pings and chunked transitions',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/web_socket_manager.ts',
    startLine: 434,
    endLine: 476,
    symbol: 'WebSocketManager.connect → ws.onmessage',
    lang: 'ts',
    summary:
      'Parses each frame, resets the inactivity timer, drops Pings, reassembles TransitionChunks and forwards messages to the client.',
    explain:
      'Server Pings exist only to prove liveness: if nothing arrives for the inactivity threshold (60s), the client closes and reconnects. Large Transitions can arrive as TransitionChunk parts that are reassembled before the client logic sees them. Once the client reports it has synced past the last reconnect, backoff resets to zero.',
    notes: [
      {
        line: 435,
        text: 'Any frame counts as a heartbeat.'
      },
      {
        line: 441,
        text: 'Pings never reach BaseConvexClient.'
      },
      {
        line: 446,
        text: 'Big transitions are split and reassembled.'
      },
      {
        line: 473,
        text: 'Backoff resets after a healthy resync.'
      }
    ],
    code: '    ws.onmessage = (message) => {\n      this.resetServerInactivityTimeout();\n      const messageLength = message.data.length;\n      let serverMessage = parseServerMessage(JSON.parse(message.data));\n      this._logVerbose(`received ws message with type ${serverMessage.type}`);\n\n      // Ping\'s only purpose is to reset the server inactivity timer.\n      if (serverMessage.type === "Ping") {\n        return;\n      }\n\n      // TransitionChunks never reach the main client logic.\n      if (serverMessage.type === "TransitionChunk") {\n        const transition = this.assembleTransition(serverMessage);\n        if (!transition) {\n          return;\n        }\n        serverMessage = transition;\n        this._logVerbose(\n          `assembled full ws message of type ${serverMessage.type}`,\n        );\n      }\n\n      if (this.transitionChunkBuffer !== null) {\n        this.transitionChunkBuffer = null;\n        this.logger.log(\n          `Received unexpected ${serverMessage.type} while buffering TransitionChunks`,\n        );\n      }\n\n      if (serverMessage.type === "Transition") {\n        this.reportLargeTransition({\n          messageLength,\n          transition: serverMessage,\n        });\n      }\n      const response = this.onMessage(serverMessage);\n      if (response.hasSyncedPastLastReconnect) {\n        // Reset backoff to 0 once all outstanding requests are complete.\n        this.retries = 0;\n        this.markConnectionStateDirty();\n      }\n    };',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.reconnect': {
    id: 'client.reconnect',
    title: 'Reconnect with jittered exponential backoff',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/web_socket_manager.ts',
    startLine: 571,
    endLine: 883,
    symbol: 'scheduleReconnect / nextBackoff',
    lang: 'ts',
    summary: 'Schedules reconnects with exponential backoff and ±50% jitter, starting at 100ms for client-side causes.',
    explain:
      'Every close path (error, server close, inactivity) ends in scheduleReconnect. When the socket reopens, BaseConvexClient sends Connect (with sessionId and maxObservedTimestamp), replays the whole query set as a fresh ModifyQuerySet, re-authenticates, and resends in-flight mutations. The server rebuilds state from scratch, so reconnects are correct by construction.',
    notes: [
      {
        line: 579,
        text: 'Delay depends on why we disconnected.'
      },
      {
        line: 878,
        text: 'Exponential growth, capped at maxBackoff.'
      },
      {
        line: 881,
        text: 'Jitter avoids thundering-herd reconnects after an outage.'
      }
    ],
    code: '  private scheduleReconnect(reason: "client" | ServerDisconnectError) {\n    // Cancel any existing scheduled reconnect to avoid multiple reconnects\n    if (this.scheduledReconnect) {\n      clearTimeout(this.scheduledReconnect.timeout);\n      this.scheduledReconnect = null;\n    }\n\n    this.socket = { state: "disconnected" };\n    const backoff = this.nextBackoff(reason);\n    this.markConnectionStateDirty();\n    this.logger.log(`Attempting reconnect in ${Math.round(backoff)}ms`);\n\n    const scheduledAt = monotonicMillis();\n    const timeoutId = setTimeout(() => {\n      // Only proceed if this timeout hasn\'t been cleared\n      if (this.scheduledReconnect?.timeout === timeoutId) {\n        this.scheduledReconnect = null;\n        this.connect();\n      }\n    }, backoff);\n\n    this.scheduledReconnect = {\n      timeout: timeoutId,\n      scheduledAt,\n      backoffMs: backoff,\n    };\n  }\n\n  /**\n// …\n  private nextBackoff(reason: "client" | ServerDisconnectError): number {\n    const initialBackoff: number =\n      reason === "client"\n        ? 100 // There\'s no evidence of a server problem, retry quickly\n        : reason === "Unknown"\n          ? this.defaultInitialBackoff\n          : serverDisconnectErrors[reason].timeout;\n\n    const baseBackoff = initialBackoff * Math.pow(2, this.retries);\n    this.retries += 1;\n    const actualBackoff = Math.min(baseBackoff, this.maxBackoff);\n    const jitter = actualBackoff * (Math.random() - 0.5);\n    return actualBackoff + jitter;\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.onOpen': {
    id: 'client.onOpen',
    title: 'On (re)connect: Connect + replay state',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/client.ts',
    startLine: 421,
    endLine: 445,
    symbol: 'BaseConvexClient onOpen',
    lang: 'ts',
    summary: 'Sends Connect, throws away remote results, and replays the query set, auth and in-flight mutations.',
    explain:
      'A fresh RemoteQuerySet starts at version zero, matching a brand-new server-side sync worker. state.restart() builds a ModifyQuerySet that re-adds every live query; requestManager.restart() resends mutations. maxObservedTimestamp lets the server avoid serving the client a snapshot older than what it already saw (no time travel backwards after reconnect).',
    notes: [
      {
        line: 426,
        text: 'First message on every socket.'
      },
      {
        line: 428,
        text: 'Prevents going back in time after reconnect.'
      },
      {
        line: 437,
        text: 'Re-add every query, re-send auth.'
      }
    ],
    code: '        onOpen: (reconnectMetadata: ReconnectMetadata) => {\n          // We have a new WebSocket!\n          this.mark("convexWebSocketOpen");\n          this.webSocketManager.sendMessage({\n            ...reconnectMetadata,\n            type: "Connect",\n            sessionId: this._sessionId,\n            maxObservedTimestamp: this.maxObservedTimestamp,\n          });\n\n          // Throw out our remote query, reissue queries\n          // and outstanding mutations, and reauthenticate.\n          this.remoteQuerySet = new RemoteQuerySet(\n            (queryId) => this.state.queryPath(queryId),\n            this.logger,\n          );\n          const [querySetModification, authModification] = this.state.restart();\n          if (authModification) {\n            this.webSocketManager.sendMessage(authModification);\n          }\n          this.webSocketManager.sendMessage(querySetModification);\n          for (const message of this.requestManager.restart()) {\n            this.webSocketManager.sendMessage(message);\n          }\n        },',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.protocol': {
    id: 'client.protocol',
    title: 'Sync protocol: client → server messages',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/protocol.ts',
    startLine: 119,
    endLine: 205,
    symbol: 'ClientMessage',
    lang: 'ts',
    summary:
      'The full set of messages the client can send: Connect, ModifyQuerySet (Add/Remove), Mutation, Action, Authenticate, Event.',
    explain:
      'Every message is JSON over one WebSocket. Queries are referenced by small integer ids that the client assigns. ModifyQuerySet and Authenticate both carry a baseVersion, making the query set and identity versioned state that the server must agree on before applying changes. Mutations and actions carry a requestId that pairs them with their responses.',
    notes: [
      {
        line: 146,
        text: 'Versioned diff of the subscription set.'
      },
      {
        line: 153,
        text: 'Request/response, matched by requestId.'
      },
      {
        line: 147,
        text: 'Server applies the diff only if its querySet version matches.'
      }
    ],
    code: 'type Connect = {\n  type: "Connect";\n  sessionId: string;\n  connectionCount: number;\n  lastCloseReason: string | null;\n  maxObservedTimestamp?: TS | undefined;\n  clientTs: number;\n};\n\nexport type AddQuery = {\n  type: "Add";\n  queryId: QueryId;\n  udfPath: string;\n  args: JSONValue[];\n  journal?: QueryJournal | undefined;\n  /**\n   * @internal\n   */\n  componentPath?: string | undefined;\n};\n\nexport type RemoveQuery = {\n  type: "Remove";\n  queryId: QueryId;\n};\n\nexport type QuerySetModification = {\n  type: "ModifyQuerySet";\n  baseVersion: QuerySetVersion;\n  newVersion: QuerySetVersion;\n  modifications: (AddQuery | RemoveQuery)[];\n};\n\nexport type MutationRequest = {\n  type: "Mutation";\n  requestId: RequestId;\n  udfPath: string;\n  args: JSONValue[];\n  // Execute the mutation on a specific component.\n  // Only admin auth is allowed to run mutations on non-root components.\n  componentPath?: string | undefined;\n};\n\nexport type ActionRequest = {\n  type: "Action";\n  requestId: RequestId;\n  udfPath: string;\n  args: JSONValue[];\n  // Execute the action on a specific component.\n  // Only admin auth is allowed to run actions on non-root components.\n  componentPath?: string | undefined;\n};\n// …\nexport type ClientMessage =\n  | Connect\n  | Authenticate\n  | QuerySetModification\n  | MutationRequest\n  | ActionRequest\n  | Event;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.protocolServer': {
    id: 'client.protocolServer',
    title: 'Sync protocol: server → client messages',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/protocol.ts',
    startLine: 229,
    endLine: 290,
    symbol: 'ServerMessage',
    lang: 'ts',
    summary:
      'StateVersion, Transition with QueryUpdated/QueryFailed/QueryRemoved, TransitionChunk, and MutationResponse with its commit ts.',
    explain:
      'StateVersion = {querySet, ts, identity}: which query set, at which database timestamp, under which identity. A Transition moves the client from startVersion to endVersion and lists only the queries whose results changed. MutationSuccess includes ts, the commit timestamp the client waits for before resolving the promise.',
    notes: [
      {
        line: 229,
        text: 'qs (querySet), ts, identity.'
      },
      {
        line: 258,
        text: 'The only way query results reach the client.'
      },
      {
        line: 274,
        text: 'MutationSuccess carries ts: the commit timestamp the client waits for (read-your-writes).'
      }
    ],
    code: 'export type StateVersion = {\n  querySet: QuerySetVersion;\n  ts: TS;\n  identity: IdentityVersion;\n};\ntype EncodedStateVersion = Omit<StateVersion, "ts"> & { ts: EncodedTS };\n\ntype StateModification =\n  | {\n      type: "QueryUpdated";\n      queryId: QueryId;\n      value: JSONValue;\n      logLines: LogLines;\n      journal: QueryJournal;\n    }\n  | {\n      type: "QueryFailed";\n      queryId: QueryId;\n      errorMessage: string;\n      logLines: LogLines;\n      errorData: JSONValue;\n      journal: QueryJournal;\n    }\n  | {\n      type: "QueryRemoved";\n      queryId: QueryId;\n    };\n\nexport type Transition = {\n  type: "Transition";\n  startVersion: StateVersion;\n  endVersion: StateVersion;\n  modifications: StateModification[];\n  clientClockSkew?: number;\n  serverTs?: number;\n};\n\nexport type TransitionChunk = {\n  type: "TransitionChunk";\n  chunk: string;\n  partNumber: number;\n  totalParts: number;\n  transitionId: string;\n};\n\ntype MutationSuccess = {\n  type: "MutationResponse";\n  requestId: RequestId;\n  success: true;\n  result: JSONValue;\n  ts: TS;\n  logLines: LogLines;\n};\ntype MutationFailed = {\n  type: "MutationResponse";\n  requestId: RequestId;\n  success: false;\n  result: string;\n  logLines: LogLines;\n  errorData?: JSONValue;\n};\nexport type MutationResponse = MutationSuccess | MutationFailed;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.auth': {
    id: 'client.auth',
    title: 'AuthenticationManager: confirming and refreshing tokens',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/authentication_manager.ts',
    startLine: 188,
    endLine: 256,
    symbol: 'AuthenticationManager.onTransition / onAuthError',
    lang: 'ts',
    summary:
      'Treats a Transition that bumps the identity version as server confirmation of a token and schedules refreshes before expiry.',
    explain:
      "Authenticate is just another versioned state change. The server re-runs subscriptions under the new identity and answers with a Transition whose endVersion.identity is higher. That Transition is the 'token accepted' signal. AuthErrors carry the base version so stale errors for an old token can be ignored. Refetch is scheduled from the JWT's iat/exp so tokens are swapped before they expire, without dropping subscriptions.",
    notes: [
      {
        line: 199,
        text: 'Not an auth transition: ignore.'
      },
      {
        line: 211,
        text: 'Server accepted the token.'
      },
      {
        line: 255,
        text: 'Rejected token: refetch and retry.'
      }
    ],
    code: '  onTransition(serverMessage: Transition) {\n    if (\n      !this.syncState.isCurrentOrNewerAuthVersion(\n        serverMessage.endVersion.identity,\n      )\n    ) {\n      // This is a stale transition - client has moved on to\n      // a newer auth version.\n      return;\n    }\n    if (\n      serverMessage.endVersion.identity <= serverMessage.startVersion.identity\n    ) {\n      // This transition did not change auth - it is not a response to Authenticate.\n      return;\n    }\n\n    this._logVerbose(\n      `auth state is ${this.authState.state} when handling transition`,\n    );\n\n    // This transition advanced the auth version, which means the token used was valid\n    // and the client and server auth states are in sync.\n    this.syncState.markAuthCompletion();\n\n    if (this.authState.state === "waitingForServerConfirmationOfCachedToken") {\n      this._logVerbose("server confirmed auth token is valid");\n      const cachedToken = this.syncState.getAuth()?.value;\n      if (this.initialAuthTokenReuse && cachedToken) {\n        this.scheduleTokenRefetch(cachedToken, serverMessage.clientClockSkew);\n      } else {\n        void this.refetchToken();\n      }\n      this.authState.config.onAuthChange(true);\n      return;\n    }\n    if (this.authState.state === "waitingForServerConfirmationOfFreshToken") {\n      this._logVerbose("server confirmed new auth token is valid");\n      this.notifyRefreshChange(false);\n      this.scheduleTokenRefetch(this.authState.token);\n      this.tokenConfirmationAttempts = 0;\n      if (!this.authState.hadAuth) {\n        this.authState.config.onAuthChange(true);\n      }\n    }\n  }\n\n  onAuthError(serverMessage: AuthError) {\n    // If the AuthError is not due to updating the token, and we\'re currently\n    // waiting on the result of a token update, ignore.\n    if (\n      serverMessage.authUpdateAttempted === false &&\n      (this.authState.state === "waitingForServerConfirmationOfFreshToken" ||\n        this.authState.state === "waitingForServerConfirmationOfCachedToken")\n    ) {\n      this._logVerbose("ignoring non-auth token expired error");\n      return;\n    }\n    const { baseVersion } = serverMessage;\n    // Versioned AuthErrors are ignored if the client advanced to\n    // a newer auth identity\n    // Error are reporting the previous version, since the server\n    // didn\'t advance, hence `+ 1`.\n    if (!this.syncState.isCurrentOrNewerAuthVersion(baseVersion + 1)) {\n      this._logVerbose("ignoring auth error for previous auth attempt");\n      return;\n    }\n    void this.tryToReauthenticate(serverMessage);\n    return;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.authState': {
    id: 'client.authState',
    title: 'LocalSyncState.setAuth: identity versions',
    repo: 'get-convex/convex-js',
    path: 'src/browser/sync/local_state.ts',
    startLine: 204,
    endLine: 218,
    symbol: 'LocalSyncState.setAuth',
    lang: 'ts',
    summary: "Builds an Authenticate message and bumps the client's identity version.",
    explain:
      "Identity is the third component of StateVersion. Each new token increments identityVersion; the server applies it only if baseVersion matches. Because query results are cached per identity, a new identity can change every subscription's results, which the server delivers in one Transition.",
    notes: [
      {
        line: 209,
        text: 'Server checks this matches its view.'
      },
      {
        line: 211,
        text: 'Bumped immediately unless paused.'
      }
    ],
    code: '  setAuth(value: string): Authenticate {\n    this.auth = {\n      tokenType: "User" as const,\n      value: value,\n    };\n    const baseVersion = this.identityVersion;\n    if (!this.paused) {\n      this.identityVersion = baseVersion + 1;\n    }\n    return {\n      type: "Authenticate",\n      baseVersion: baseVersion,\n      ...this.auth,\n    };\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.usePaginatedQuery': {
    id: 'client.usePaginatedQuery',
    title: 'usePaginatedQuery: pages are separate reactive queries',
    repo: 'get-convex/convex-js',
    path: 'src/react/use_paginated_query.ts',
    startLine: 318,
    endLine: 440,
    symbol: 'usePaginatedQuery',
    lang: 'ts',
    summary:
      'Each loaded page is its own subscribed query with a fixed cursor range; oversized pages are split in two.',
    explain:
      'loadMore adds a new query with paginationOpts {numItems, cursor: continueCursor}. Once a page has loaded, its end is pinned by the server (endCursor), so later inserts land inside existing pages instead of shifting page boundaries: pages grow or shrink reactively. If a page grows past twice the requested size or the server recommends it, the hook replaces it with two queries split at splitCursor.',
    notes: [
      {
        line: 329,
        text: 'Server-driven page splitting.'
      },
      {
        line: 331,
        text: 'Client-driven split for pages that grew.'
      },
      {
        line: 426,
        text: 'Next page starts exactly where the last ended.'
      }
    ],
    code: '      const ongoingSplit = currState.ongoingSplits[pageKey];\n      if (ongoingSplit !== undefined) {\n        if (\n          resultsObject[ongoingSplit[0]] !== undefined &&\n          resultsObject[ongoingSplit[1]] !== undefined\n        ) {\n          // Both pages of the split have results now. Swap them in.\n          setState(completeSplitQuery(pageKey));\n        }\n      } else if (\n        currResult.splitCursor &&\n        (currResult.pageStatus === "SplitRecommended" ||\n          currResult.pageStatus === "SplitRequired" ||\n          currResult.page.length > options.initialNumItems * 2)\n      ) {\n        // If a single page has more than double the expected number of items,\n        // or if the server requests a split, split the page into two.\n        setState(\n          splitQuery(\n            pageKey,\n            currResult.splitCursor,\n            currResult.continueCursor,\n          ),\n        );\n      }\n// …\n    const continueCursor = maybeLastResult.continueCursor;\n    let alreadyLoadingMore = false;\n    return {\n      status: "CanLoadMore",\n      isLoading: false,\n      loadMore: (numItems: number) => {\n        if (!alreadyLoadingMore) {\n          alreadyLoadingMore = true;\n          setState((prevState) => {\n            const pageKeys = [...prevState.pageKeys, prevState.nextPageKey];\n            const queries = { ...prevState.queries };\n            queries[prevState.nextPageKey] = {\n              query: prevState.query,\n              args: {\n                ...prevState.args,\n                paginationOpts: {\n                  numItems,\n                  cursor: continueCursor,\n                  id: prevState.id,\n                },\n              },\n            };\n            return {\n              ...prevState,\n              nextPageKey: prevState.nextPageKey + 1,\n              pageKeys,\n              queries,\n            };\n          });\n        }\n      },\n    } as const;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'client.httpClient': {
    id: 'client.httpClient',
    title: 'ConvexHttpClient: one-shot queries and queued mutations',
    repo: 'get-convex/convex-js',
    path: 'src/browser/http_client.ts',
    startLine: 300,
    endLine: 427,
    symbol: 'ConvexHttpClient.queryInner / processMutationQueue',
    lang: 'ts',
    summary:
      'Non-reactive client: POSTs to /api/query or /api/mutation and serializes mutations through a local queue.',
    explain:
      'No WebSocket, no subscriptions, no Transitions: you get one result at one timestamp. query_at_ts lets several queries read the same snapshot. Mutations are queued and executed one at a time by default to keep the in-order guarantee the WebSocket client gets for free.',
    notes: [
      {
        line: 322,
        text: 'Pin a query to a specific timestamp.'
      },
      {
        line: 325,
        text: 'Plain HTTPS POST.'
      },
      {
        line: 421,
        text: 'One mutation at a time: ordering preserved.'
      }
    ],
    code: '    const headers: Record<string, string> = {\n      "Content-Type": "application/json",\n      "Convex-Client": `npm-${version}`,\n    };\n    if (this.adminAuth) {\n      headers["Authorization"] = `Convex ${this.adminAuth}`;\n    } else if (this.auth) {\n      headers["Authorization"] = `Bearer ${this.auth}`;\n    }\n    const localFetch = this.fetch || specifiedFetch || fetch;\n\n    const timestamp = options.timestampPromise\n      ? await options.timestampPromise\n      : undefined;\n\n    const body = JSON.stringify({\n      path: name,\n      format: "convex_encoded_json",\n      args,\n      ...(timestamp ? { ts: timestamp } : {}),\n    });\n    const endpoint = timestamp\n      ? `${this.address}/api/query_at_ts`\n      : `${this.address}/api/query`;\n\n    const response = await localFetch(endpoint, {\n      ...this.fetchOptions,\n      body,\n      method: "POST",\n      headers: headers,\n    });\n    if (!response.ok && response.status !== STATUS_CODE_UDF_FAILED) {\n      throw new Error(await response.text());\n    }\n    const respJSON = await response.json();\n\n    if (this.debug) {\n      for (const line of respJSON.logLines ?? []) {\n        logForFunction(this.logger, "info", "query", name, line);\n      }\n    }\n    switch (respJSON.status) {\n      case "success":\n        return jsonToConvex(respJSON.value);\n      case "error":\n        if (respJSON.errorData !== undefined) {\n          throw forwardErrorData(\n            respJSON.errorData,\n            new ConvexError(respJSON.errorMessage),\n          );\n        }\n        throw new Error(respJSON.errorMessage);\n      default:\n        throw new Error(`Invalid response: ${JSON.stringify(respJSON)}`);\n    }\n  }\n\n// …\n  private async processMutationQueue() {\n    if (this.isProcessingQueue) {\n      return;\n    }\n\n    this.isProcessingQueue = true;\n    while (this.mutationQueue.length > 0) {\n      const { mutation, args, resolve, reject } = this.mutationQueue.shift()!;\n      try {\n        const result = await this.mutationInner(mutation, args);\n        resolve(result);\n      } catch (error) {\n        reject(error);\n      }\n    }\n    this.isProcessingQueue = false;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.registration': {
    id: 'server.registration',
    title: 'mutationGeneric: what `mutation({...})` actually builds',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/registration_impl.ts',
    startLine: 49,
    endLine: 265,
    symbol: 'mutationGeneric / invokeMutation',
    lang: 'ts',
    summary:
      'Wraps your handler in an object the Rust host can call: it builds ctx from syscall-backed shims and exports validators as JSON.',
    explain:
      'Your exported mutation is a function object tagged isMutation/isPublic with invokeMutation, exportArgs and exportReturns. On push the backend calls exportArgs/exportReturns to read validators as JSON, and the host validates args before your handler runs. At call time invokeMutation parses the JSON args, builds ctx (db writer, auth, storage, scheduler, runQuery/runMutation), awaits the handler, and returns JSON.',
    notes: [
      {
        line: 57,
        text: 'ctx.db is a syscall-backed object, not a DB connection.'
      },
      {
        line: 60,
        text: "Scheduling is part of the mutation's transaction."
      },
      {
        line: 181,
        text: 'Validators are exported as JSON for the backend.'
      },
      {
        line: 260,
        text: 'Entry point the isolate calls.'
      }
    ],
    code: 'async function invokeMutation<\n  F extends (ctx: GenericMutationCtx<GenericDataModel>, ...args: any) => any,\n>(func: F, argsStr: string, visibility: FunctionVisibility) {\n  // TODO(presley): Change the function signature and propagate the requestId from Rust.\n  // Ok, to mock it out for now, since queries are only running in V8.\n  const requestId = "";\n  const args = jsonToConvex(JSON.parse(argsStr));\n  const mutationCtx = {\n    db: setupWriter(),\n    auth: setupAuth(requestId),\n    storage: setupStorageWriter(requestId),\n    scheduler: setupMutationScheduler(),\n    meta: setupMutationMeta(visibility),\n\n    runQuery: (reference: any, args?: any, options?: any) =>\n      options?.useStaleSnapshot\n        ? runUdf("snapshotQuery", reference, args, options?.transactionLimits)\n        : runUdf("query", reference, args, options?.transactionLimits),\n    runMutation: (reference: any, args?: any, options?: any) =>\n      runUdf("mutation", reference, args, options?.transactionLimits),\n  };\n  const result = await invokeFunction(func, mutationCtx, args as any);\n  validateReturnValue(result);\n  return JSON.stringify(convexToJson(result === undefined ? null : result));\n}\n// …\nfunction exportArgs(functionDefinition: FunctionDefinition) {\n  return () => {\n    let args: GenericValidator = v.any();\n    if (\n      typeof functionDefinition === "object" &&\n      functionDefinition.args !== undefined\n    ) {\n      args = asObjectValidator(functionDefinition.args);\n    }\n    return JSON.stringify(args.json, strictReplacer);\n  };\n// …\nexport const mutationGeneric: MutationBuilder<any, "public"> = ((\n  functionDefinition: FunctionDefinition,\n) => {\n  const handler = (\n    typeof functionDefinition === "function"\n      ? functionDefinition\n      : functionDefinition.handler\n  ) as (ctx: GenericMutationCtx<any>, args: any) => any;\n  const func = dontCallDirectly("mutation", handler) as RegisteredMutation<\n    "public",\n    any,\n    any\n  >;\n\n  assertNotBrowser();\n  func.isMutation = true;\n  func.isPublic = true;\n  func.invokeMutation = (argsStr) => invokeMutation(handler, argsStr, "public");\n  func.exportArgs = exportArgs(functionDefinition);\n  func.exportReturns = exportReturns(functionDefinition);\n  func._handler = handler;\n  return func;\n}) as MutationBuilder<any, "public">;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.queryCtx': {
    id: 'server.queryCtx',
    title: 'invokeQuery: the query ctx',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/registration_impl.ts',
    startLine: 329,
    endLine: 352,
    symbol: 'invokeQuery',
    lang: 'ts',
    summary: 'Builds a read-only ctx for queries: db reader, auth, storage reader, runQuery.',
    explain:
      'Compare with invokeMutation: no writer, no scheduler. This is enforced at the API level and again by the host, which runs queries in a read-only transaction. Queries can be cached and re-run on invalidation precisely because their only inputs are args, identity and database reads.',
    notes: [
      {
        line: 337,
        text: 'Read-only database API.'
      },
      {
        line: 341,
        text: 'Nested queries share the same transaction.'
      }
    ],
    code: 'async function invokeQuery<\n  F extends (ctx: GenericQueryCtx<GenericDataModel>, ...args: any) => any,\n>(func: F, argsStr: string, visibility: FunctionVisibility) {\n  // TODO(presley): Change the function signature and propagate the requestId from Rust.\n  // Ok, to mock it out for now, since queries are only running in V8.\n  const requestId = "";\n  const args = jsonToConvex(JSON.parse(argsStr));\n  const queryCtx = {\n    db: setupReader(),\n    auth: setupAuth(requestId),\n    storage: setupStorageReader(requestId),\n    meta: setupQueryMeta(visibility),\n    runQuery: (reference: any, args?: any, options?: any) => {\n      if (options?.useStaleSnapshot) {\n        throw new Error(\n          "`useStaleSnapshot` is only supported in mutations, not queries.",\n        );\n      }\n      return runUdf("query", reference, args, options?.transactionLimits);\n    },\n  };\n  const result = await invokeFunction(func, queryCtx, args as any);\n  validateReturnValue(result);\n  return JSON.stringify(convexToJson(result === undefined ? null : result));',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.actionCtx': {
    id: 'server.actionCtx',
    title: 'invokeAction: actions have no ctx.db',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/registration_impl.ts',
    startLine: 500,
    endLine: 514,
    symbol: 'invokeAction',
    lang: 'ts',
    summary: 'Actions get runQuery/runMutation/runAction, scheduler, storage and vectorSearch, but no database handle.',
    explain:
      'Actions are not transactions. Each ctx.runQuery or ctx.runMutation inside an action is a separate transaction at its own timestamp, which is why consecutive runQuery calls in an action can see different database states.',
    notes: [
      {
        line: 504,
        text: 'runQuery/runMutation/runAction via syscalls.'
      },
      {
        line: 510,
        text: 'Vector search is action-only.'
      }
    ],
    code: 'async function invokeAction<\n  F extends (ctx: GenericActionCtx<GenericDataModel>, ...args: any) => any,\n>(func: F, requestId: string, argsStr: string, visibility: FunctionVisibility) {\n  const args = jsonToConvex(JSON.parse(argsStr));\n  const calls = setupActionCalls(requestId);\n  const ctx = {\n    ...calls,\n    auth: setupAuth(requestId),\n    scheduler: setupActionScheduler(requestId),\n    storage: setupStorageActionWriter(requestId),\n    vectorSearch: setupActionVectorSearch(requestId) as any,\n    meta: setupActionMeta(visibility),\n  };\n  const result = await invokeFunction(func, ctx, args as any);\n  return JSON.stringify(convexToJson(result === undefined ? null : result));',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.runUdf': {
    id: 'server.runUdf',
    title: 'runUdf: ctx.runQuery / ctx.runMutation',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/registration_impl.ts',
    startLine: 755,
    endLine: 772,
    symbol: 'runUdf',
    lang: 'ts',
    summary: 'Nested function calls are a single async syscall, 1.0/runUdf, handled by the Rust host.',
    explain:
      'Inside a mutation, ctx.runMutation runs the callee as a sub-transaction in the same overall transaction. From an action, the same syscall starts an independent transaction. Either way the JS side only sends a function address and JSON args.',
    notes: [
      {
        line: 770,
        text: 'Host decides how to run the nested call.'
      }
    ],
    code: 'async function runUdf(\n  udfType: "query" | "mutation" | "snapshotQuery",\n  f: any,\n  args?: Record<string, Value>,\n  transactionLimits?: Record<string, number>,\n): Promise<any> {\n  const queryArgs = parseArgs(args);\n  const syscallArgs: Record<string, any> = {\n    udfType,\n    args: convexToJson(queryArgs),\n    ...getFunctionAddress(f),\n  };\n  if (transactionLimits) {\n    syscallArgs.transactionLimits = transactionLimits;\n  }\n  const result = await performAsyncSyscall("1.0/runUdf", syscallArgs);\n  return jsonToConvex(result);\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.syscall': {
    id: 'server.syscall',
    title: 'performSyscall: JS → Rust boundary',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/syscall.ts',
    startLine: 1,
    endLine: 55,
    symbol: 'performSyscall / performAsyncSyscall',
    lang: 'ts',
    summary:
      'Every ctx operation is a JSON string passed to a host function (global `Convex`) that the Rust isolate injects.',
    explain:
      "Inside the V8 isolate there is no network, filesystem or database driver. The host installs a global Convex object with syscall (sync) and asyncSyscall (returns a Promise resolved by Rust). ctx.db.get, insert, query streaming, scheduling and auth all become strings like '1.0/get' with JSON args. This narrow boundary is how the Rust side records every read into the read set and buffers every write.",
    notes: [
      {
        line: 4,
        text: 'Injected by the isolate host, not a Node global.'
      },
      {
        line: 24,
        text: 'Synchronous call into Rust.'
      },
      {
        line: 40,
        text: 'Async call: Rust resolves the promise.'
      }
    ],
    code: 'import { ConvexError } from "../../values/errors.js";\nimport { jsonToConvex } from "../../values/value.js";\n\ndeclare const Convex: {\n  syscall: (op: string, jsonArgs: string) => string;\n  asyncSyscall: (op: string, jsonArgs: string) => Promise<string>;\n  jsSyscall: (op: string, args: Record<string, any>) => any;\n};\n/**\n * Perform a syscall, taking in a JSON-encodable object as an argument, serializing with\n * JSON.stringify, calling into Rust, and then parsing the response as a JSON-encodable\n * value. If one of your arguments is a Convex value, you must call `convexToJson` on it\n * before passing it to this function, and if the return value has a Convex value, you\'re\n * also responsible for calling `jsonToConvex`: This layer only deals in JSON.\n */\n\nexport function performSyscall(op: string, arg: Record<string, any>): any {\n  if (typeof Convex === "undefined" || Convex.syscall === undefined) {\n    throw new Error(\n      "The Convex database and auth objects are being used outside of a Convex backend. " +\n        "Did you mean to use `useQuery` or `useMutation` to call a Convex function?",\n    );\n  }\n  const resultStr = Convex.syscall(op, JSON.stringify(arg));\n  return JSON.parse(resultStr);\n}\n\nexport async function performAsyncSyscall(\n  op: string,\n  arg: Record<string, any>,\n): Promise<any> {\n  if (typeof Convex === "undefined" || Convex.asyncSyscall === undefined) {\n    throw new Error(\n      "The Convex database and auth objects are being used outside of a Convex backend. " +\n        "Did you mean to use `useQuery` or `useMutation` to call a Convex function?",\n    );\n  }\n  let resultStr;\n  try {\n    resultStr = await Convex.asyncSyscall(op, JSON.stringify(arg));\n  } catch (e: any) {\n    // Rethrow the exception to attach stack trace starting from here.\n    // If the error came from JS it will include its own stack trace in the message.\n    // If it came from Rust it won\'t.\n\n    // This only happens if we\'re propagating ConvexErrors\n    if (e.data !== undefined) {\n      const rethrown = new ConvexError(e.message);\n      rethrown.data = jsonToConvex(e.data);\n      throw rethrown;\n    }\n    throw new Error(e.message);\n  }\n  return JSON.parse(resultStr);\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.dbReader': {
    id: 'server.dbReader',
    title: 'Query builder: withIndex, filter, streaming',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/query_impl.ts',
    startLine: 51,
    endLine: 272,
    symbol: 'QueryInitializerImpl / QueryImpl',
    lang: 'ts',
    summary: 'The query builder only serializes a plan; execution streams results from Rust one document at a time.',
    explain:
      'withIndex produces {source: IndexRange, range}, filter appends a serialized expression, and nothing touches the database until you iterate. Then 1.0/queryStream hands the whole plan to Rust and 1.0/queryStreamNext pulls rows. Note that filter expressions are evaluated in Rust, not JS, but they still run after the rows are read from the index range: every scanned row is in your read set and counts toward limits.',
    notes: [
      {
        line: 62,
        text: 'The index range becomes the read-set interval.'
      },
      {
        line: 197,
        text: 'Plan handed to the host.'
      },
      {
        line: 238,
        text: 'Filters are data, evaluated by Rust after the scan.'
      },
      {
        line: 264,
        text: 'Pull-based streaming, one document per call.'
      }
    ],
    code: '  withIndex(\n    indexName: string,\n    indexRange?: (q: IndexRangeBuilderImpl) => IndexRangeBuilderImpl,\n  ): QueryImpl {\n    validateArg(indexName, 1, "withIndex", "indexName");\n    let rangeBuilder = IndexRangeBuilderImpl.new();\n    if (indexRange !== undefined) {\n      rangeBuilder = indexRange(rangeBuilder);\n    }\n    return new QueryImpl({\n      source: {\n        type: "IndexRange",\n        indexName: this.tableName + "." + indexName,\n        range: rangeBuilder.export(),\n        order: null,\n      },\n      operators: [],\n    });\n  }\n// …\n  private startQuery(): number {\n    if (this.state.type === "executing") {\n      throw new Error("Iteration can only begin on a query once.");\n    }\n    if (this.state.type === "closed" || this.state.type === "consumed") {\n      throwClosedError(this.state.type);\n    }\n    const query = this.state.query;\n    const { queryId } = performSyscall("1.0/queryStream", { query, version });\n    this.state = { type: "executing", queryId };\n    return queryId;\n  }\n// …\n  filter(\n    predicate: (\n      q: FilterBuilder<GenericTableInfo>,\n    ) => ExpressionOrValue<boolean>,\n  ): any {\n    validateArg(predicate, 1, "filter", "predicate");\n    const query = this.takeQuery();\n    if (query.operators.length >= MAX_QUERY_OPERATORS) {\n      throw new Error(\n        `Can\'t construct query with more than ${MAX_QUERY_OPERATORS} operators`,\n      );\n    }\n    query.operators.push({\n      filter: serializeExpression(predicate(filterBuilderImpl)),\n    });\n    return new QueryImpl(query);\n  }\n\n// …\n  async next(): Promise<IteratorResult<any>> {\n    if (this.state.type === "closed" || this.state.type === "consumed") {\n      throwClosedError(this.state.type);\n    }\n    // Allow calling `.next()` when the query is in "preparing" state to implicitly start the\n    // query. This allows the developer to call `.next()` on the query without having to use\n    // a `for await` statement.\n    const queryId =\n      this.state.type === "preparing" ? this.startQuery() : this.state.queryId;\n    const { value, done } = await performAsyncSyscall("1.0/queryStreamNext", {\n      queryId,\n    });\n    if (done) {\n      this.closeQuery();\n    }\n    const convexValue = jsonToConvex(value);\n    return { value: convexValue, done };\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.paginate': {
    id: 'server.paginate',
    title: 'paginate: cursors via 1.0/queryPage',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/query_impl.ts',
    startLine: 279,
    endLine: 313,
    symbol: 'QueryImpl.paginate',
    lang: 'ts',
    summary: 'One syscall returns a page plus continueCursor, splitCursor and pageStatus.',
    explain:
      'Cursors are opaque encodings of a position in the index. endCursor pins the end of a page so a reactive page keeps the same bounds as data changes. maximumRowsRead caps how much is scanned, which is how the server can return SplitRequired for a page that would exceed limits.',
    notes: [
      {
        line: 294,
        text: 'Pinned page end for reactive pagination.'
      },
      {
        line: 297,
        text: 'Single host call per page.'
      }
    ],
    code: '  async paginate(\n    paginationOpts: PaginationOptions,\n  ): Promise<PaginationResult<any>> {\n    validateArg(paginationOpts, 1, "paginate", "options");\n    if (\n      typeof paginationOpts?.numItems !== "number" ||\n      paginationOpts.numItems < 0\n    ) {\n      throw new Error(\n        `\\`options.numItems\\` must be a positive number. Received \\`${paginationOpts?.numItems}\\`.`,\n      );\n    }\n    const query = this.takeQuery();\n    const pageSize = paginationOpts.numItems;\n    const cursor = paginationOpts.cursor;\n    const endCursor = paginationOpts?.endCursor ?? null;\n    const maximumRowsRead = paginationOpts.maximumRowsRead ?? null;\n    const { page, isDone, continueCursor, splitCursor, pageStatus } =\n      await performAsyncSyscall("1.0/queryPage", {\n        query,\n        cursor,\n        endCursor,\n        pageSize,\n        maximumRowsRead,\n        maximumBytesRead: paginationOpts.maximumBytesRead,\n        version,\n      });\n    return {\n      page: page.map((json: string) => jsonToConvex(json)),\n      isDone,\n      continueCursor,\n      splitCursor,\n      pageStatus,\n    };\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.indexRange': {
    id: 'server.indexRange',
    title: 'IndexRangeBuilder.eq',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/index_range_builder_impl.ts',
    startLine: 17,
    endLine: 56,
    symbol: 'IndexRangeBuilderImpl',
    lang: 'ts',
    summary: 'Range expressions are accumulated as a list of {type, fieldPath, value} and exported to the query plan.',
    explain:
      "q.eq('a', 1).gt('b', 2) is just a list of serialized expressions. The backend validates that eqs come first in index-field order followed by at most one lower and one upper bound, then turns it into a contiguous key interval. The builder is single-use (consume()) to force the chaining style.",
    notes: [
      {
        line: 44,
        text: 'Each builder can be used once.'
      },
      {
        line: 51,
        text: 'Serialized range expression.'
      }
    ],
    code: 'export class IndexRangeBuilderImpl\n  extends IndexRange\n  implements\n    IndexRangeBuilder<GenericDocument, GenericIndexFields>,\n    LowerBoundIndexRangeBuilder<GenericDocument, string>,\n    UpperBoundIndexRangeBuilder<GenericDocument, string>\n{\n  private rangeExpressions: ReadonlyArray<SerializedRangeExpression>;\n  private isConsumed: boolean;\n  private constructor(\n    rangeExpressions: ReadonlyArray<SerializedRangeExpression>,\n  ) {\n    super();\n    this.rangeExpressions = rangeExpressions;\n    this.isConsumed = false;\n  }\n\n  static new(): IndexRangeBuilderImpl {\n    return new IndexRangeBuilderImpl([]);\n  }\n\n  private consume() {\n    if (this.isConsumed) {\n      throw new Error(\n        "IndexRangeBuilder has already been used! Chain your method calls like `q => q.eq(...).eq(...)`. See https://docs.convex.dev/using/indexes",\n      );\n    }\n    this.isConsumed = true;\n  }\n\n  eq(fieldName: string, value: Value) {\n    this.consume();\n    return new IndexRangeBuilderImpl(\n      this.rangeExpressions.concat({\n        type: "Eq",\n        fieldPath: fieldName,\n        value: convexOrUndefinedToJson(value),\n      }),\n    );\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.dbWriter': {
    id: 'server.dbWriter',
    title: 'ctx.db writes: insert, patch, replace, delete',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/database_impl.ts',
    startLine: 95,
    endLine: 136,
    symbol: 'insert / patch / replace / delete_',
    lang: 'ts',
    summary: "Each write is an async syscall; Rust buffers it in the transaction's pending writes until commit.",
    explain:
      "Writes are not sent to storage when you call them. The host validates them against the schema and stages them in the transaction; the function's later reads see its own pending writes. Only after the handler returns does the committer validate the read set (OCC) and persist everything atomically. patch maps to shallowMerge.",
    notes: [
      {
        line: 98,
        text: 'System tables are written only by the host.'
      },
      {
        line: 102,
        text: 'Returns the new _id, assigned by the host.'
      },
      {
        line: 113,
        text: 'patch = shallow merge.'
      }
    ],
    code: '\nasync function insert(tableName: string, value: any) {\n  if (tableName.startsWith("_")) {\n    throw new Error("System tables (prefixed with `_`) are read-only.");\n  }\n  validateArg(tableName, 1, "insert", "table");\n  validateArg(value, 2, "insert", "value");\n  const syscallJSON = await performAsyncSyscall("1.0/insert", {\n    table: tableName,\n    value: convexToJson(value),\n  });\n  const syscallResult = jsonToConvex(syscallJSON) as any;\n  return syscallResult._id;\n}\n\nasync function patch(table: string | undefined, id: any, value: any) {\n  validateArg(id, 1, "patch", "id");\n  validateArg(value, 2, "patch", "value");\n  await performAsyncSyscall("1.0/shallowMerge", {\n    id: convexToJson(id),\n    value: patchValueToJson(value as Value),\n    table,\n  });\n}\n\nasync function replace(table: string | undefined, id: any, value: any) {\n  validateArg(id, 1, "replace", "id");\n  validateArg(value, 2, "replace", "value");\n  await performAsyncSyscall("1.0/replace", {\n    id: convexToJson(id),\n    value: convexToJson(value),\n    table,\n  });\n}\n\nasync function delete_(table: string | undefined, id: any) {\n  validateArg(id, 1, "delete", "id");\n  await performAsyncSyscall("1.0/remove", {\n    id: convexToJson(id),\n    table,\n  });\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.scheduler': {
    id: 'server.scheduler',
    title: 'ctx.scheduler: scheduling is a database write',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/scheduler_impl.ts',
    startLine: 17,
    endLine: 106,
    symbol: 'setupMutationScheduler',
    lang: 'ts',
    summary:
      'runAfter/runAt become 1.0/schedule syscalls that insert a row into _scheduled_functions inside the current transaction.',
    explain:
      'Because scheduling from a mutation is just a write in the same transaction, the job exists if and only if the mutation commits. If the mutation retries due to an OCC conflict or throws, the scheduled job disappears with it. Note Date.now() here: inside a mutation it is fixed for the whole execution, so the computed run time is deterministic across retries.',
    notes: [
      {
        line: 25,
        text: 'Transactional insert into _scheduled_functions.'
      },
      {
        line: 99,
        text: 'Uses the deterministic Date.now of the function run.'
      }
    ],
    code: 'export function setupMutationScheduler(): Scheduler {\n  return {\n    runAfter: async (\n      delayMs: number,\n      functionReference: SchedulableFunctionReferenceCompat,\n      args?: Record<string, Value>,\n    ) => {\n      const syscallArgs = runAfterSyscallArgs(delayMs, functionReference, args);\n      return await performAsyncSyscall("1.0/schedule", syscallArgs);\n    },\n    runAt: async (\n      ms_since_epoch_or_date: number | Date,\n      functionReference: SchedulableFunctionReferenceCompat,\n      args?: Record<string, Value>,\n    ) => {\n      const syscallArgs = runAtSyscallArgs(\n        ms_since_epoch_or_date,\n        functionReference,\n        args,\n      );\n      return await performAsyncSyscall("1.0/schedule", syscallArgs);\n    },\n    cancel: async (id: Id<"_scheduled_functions">) => {\n      validateArg(id, 1, "cancel", "id");\n      const args = { id: convexToJson(id) };\n      await performAsyncSyscall("1.0/cancel_job", args);\n    },\n  };\n}\n// …\nfunction runAfterSyscallArgs(\n  delayMs: number,\n  functionReference: SchedulableFunctionReferenceCompat,\n  args?: Record<string, Value>,\n) {\n  if (typeof delayMs !== "number") {\n    throw new Error("`delayMs` must be a number");\n  }\n  if (!isFinite(delayMs)) {\n    throw new Error("`delayMs` must be a finite number");\n  }\n  if (delayMs < 0) {\n    throw new Error("`delayMs` must be non-negative");\n  }\n  const functionArgs = parseArgs(args);\n  const address = getFunctionAddress(functionReference);\n  // Note the syscall expects a unix timestamp, measured in seconds.\n  const ts = (Date.now() + delayMs) / 1000.0;\n  return {\n    ...address,\n    ts,\n    args: convexToJson(functionArgs),\n    version,\n  };\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.auth': {
    id: 'server.auth',
    title: 'ctx.auth.getUserIdentity',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/authentication_impl.ts',
    startLine: 1,
    endLine: 12,
    symbol: 'setupAuth',
    lang: 'ts',
    summary:
      'getUserIdentity is one syscall; the identity was verified by the host from the JWT before your function ran.',
    explain:
      'JWT verification happens on the Rust side when the client sends Authenticate (or per HTTP request). Your function only reads the already-verified identity. Because identity is an input to the function, it is part of the query cache key.',
    notes: [
      {
        line: 7,
        text: 'Verified identity provided by the host.'
      }
    ],
    code: 'import { Auth } from "../authentication.js";\nimport { performAsyncSyscall } from "./syscall.js";\n\nexport function setupAuth(requestId: string): Auth {\n  return {\n    getUserIdentity: async () => {\n      return await performAsyncSyscall("1.0/getUserIdentity", {\n        requestId,\n      });\n    },\n  };\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.storage': {
    id: 'server.storage',
    title: 'ctx.storage: file storage syscalls',
    repo: 'get-convex/convex-js',
    path: 'src/server/impl/storage_impl.ts',
    startLine: 13,
    endLine: 81,
    symbol: 'setupStorageReader / setupStorageWriter',
    lang: 'ts',
    summary:
      'Storage operations are syscalls; generateUploadUrl returns a short-lived URL the browser POSTs file bytes to.',
    explain:
      'Mutations can generate upload URLs, delete files and read metadata, but bytes are not streamed through the mutation. In actions, store/get use JS-level syscalls that pass Blobs efficiently. File metadata lives in the _storage system table, so file references are ordinary, reactive documents.',
    notes: [
      {
        line: 37,
        text: 'Client uploads directly to this URL.'
      },
      {
        line: 56,
        text: 'Store raw bytes (base64) from a function.'
      }
    ],
    code: 'export function setupStorageReader(requestId: string): StorageReader {\n  return {\n    getUrl: async (storageId: FileStorageId) => {\n      validateArg(storageId, 1, "getUrl", "storageId");\n      return await performAsyncSyscall("1.0/storageGetUrl", {\n        requestId,\n        version,\n        storageId,\n      });\n    },\n    getMetadata: async (storageId: FileStorageId): Promise<FileMetadata> => {\n      return await performAsyncSyscall("1.0/storageGetMetadata", {\n        requestId,\n        version,\n        storageId,\n      });\n    },\n  };\n}\n\nexport function setupStorageWriter(requestId: string): StorageWriter {\n  const reader = setupStorageReader(requestId);\n  return {\n    generateUploadUrl: async () => {\n      return await performAsyncSyscall("1.0/storageGenerateUploadUrl", {\n        requestId,\n        version,\n      });\n    },\n    delete: async (storageId: FileStorageId) => {\n      await performAsyncSyscall("1.0/storageDelete", {\n        requestId,\n        version,\n        storageId,\n      });\n    },\n    store: async (blob: Blob, options?: { sha256?: string }) => {\n      if (!(blob instanceof Blob)) {\n        throw new Error(\n          "store() expects a Blob. If you are trying to store a Request, `await request.blob()` will give you the correct input.",\n        );\n      }\n      const bytes = new Uint8Array(await blob.arrayBuffer());\n      return await performAsyncSyscall("1.0/storageStore", {\n        requestId,\n        version,\n        blob: fromByteArray(bytes),\n        contentType: blob.type,\n        sha256: options?.sha256,\n      });\n    },\n    get: async (storageId: FileStorageId) => {\n      const result: { blob: string; contentType: string | null } | null =\n        await performAsyncSyscall("1.0/storageGet", {\n          requestId,\n          version,\n          storageId,\n        });\n      if (result === null) {\n        return null;\n      }\n      return new Blob([toByteArray(result.blob)], {\n        type: result.contentType ?? "",\n      });\n    },\n    getUrl: reader.getUrl,\n    getMetadata: reader.getMetadata,\n  };\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'values.validators': {
    id: 'values.validators',
    title: 'v.id and validator JSON',
    repo: 'get-convex/convex-js',
    path: 'src/values/validators.ts',
    startLine: 69,
    endLine: 109,
    symbol: 'VId',
    lang: 'ts',
    summary: 'Validators are classes whose main runtime job is producing JSON (`.json`) that the backend enforces.',
    explain:
      "v.id('users') carries the table name. Its json form {type: 'id', tableName} is shipped to the backend during push, together with schema validators. The backend checks args, return values and documents against these descriptions, so validation happens in Rust and is not skippable by a client.",
    notes: [
      {
        line: 81,
        text: 'Discriminant used by tooling and codegen.'
      },
      {
        line: 101,
        text: 'What the backend actually receives.'
      }
    ],
    code: 'export class VId<\n  Type,\n  IsOptional extends OptionalProperty = "required",\n> extends BaseValidator<Type, IsOptional> {\n  /**\n   * The name of the table that the validated IDs must belong to.\n   */\n  readonly tableName: TableNameFromType<Type>;\n\n  /**\n   * The kind of validator, `"id"`.\n   */\n  readonly kind = "id" as const;\n\n  /**\n   * Usually you\'d use `v.id(tableName)` instead.\n   */\n  constructor({\n    isOptional,\n    tableName,\n  }: {\n    isOptional: IsOptional;\n    tableName: TableNameFromType<Type>;\n  }) {\n    super({ isOptional });\n    if (typeof tableName !== "string") {\n      throw new Error("v.id(tableName) requires a string");\n    }\n    this.tableName = tableName;\n  }\n  /** @internal */\n  get json(): ValidatorJSON {\n    return { type: "id", tableName: this.tableName };\n  }\n  /** Allow this field to be validated as absent. */\n  optional() {\n    return new VId<Type | undefined, "optional">({\n      isOptional: "optional",\n      tableName: this.tableName,\n    });\n  }',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'values.id': {
    id: 'values.id',
    title: 'Id<T>: just a branded string',
    repo: 'get-convex/convex-js',
    path: 'src/values/value.ts',
    startLine: 32,
    endLine: 52,
    symbol: 'Id',
    lang: 'ts',
    summary: 'Ids are URL-safe base32 strings at runtime; the table name exists only in the TypeScript type.',
    explain:
      "The client never decodes ids. Table membership is checked server-side: the encoded id contains the table number and a checksum, and v.id('table') rejects ids from other tables.",
    notes: [
      {
        line: 40,
        text: 'Encoding is opaque to the client.'
      },
      {
        line: 52,
        text: 'Compile-time brand only.'
      }
    ],
    code: '/**\n * An identifier for a document in Convex.\n *\n * Convex documents are uniquely identified by their `Id`, which is accessible\n * on the `_id` field. To learn more, see [Document IDs](https://docs.convex.dev/database/document-ids).\n *\n * Documents can be loaded using `db.get(tableName, id)` in query and mutation functions.\n *\n * IDs are base 32 encoded strings which are URL safe.\n *\n * IDs are just strings at runtime, but this type can be used to distinguish them from other\n * strings at compile time.\n *\n * If you\'re using code generation, use the `Id` type generated for your data model in\n * `convex/_generated/dataModel.d.ts`.\n *\n * @typeParam TableName - A string literal type of the table name (like "users").\n *\n * @public\n */\nexport type Id<TableName extends string> = string & { __tableName: TableName };',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'cli.bundle': {
    id: 'cli.bundle',
    title: 'bundle(): esbuild for the isolate or Node',
    repo: 'get-convex/convex-js',
    path: 'src/bundler/index.ts',
    startLine: 182,
    endLine: 250,
    symbol: 'bundle',
    lang: 'ts',
    summary:
      "convex dev / deploy bundle your convex/ folder with esbuild, separately for the V8 isolate and for 'use node' files.",
    explain:
      "Each output file becomes a module {path, source, sourceMap, environment}. environment is 'isolate' for the default runtime and 'node' for 'use node' files, which run in a separate Node executor. These bundles are what gets uploaded and stored by the backend.",
    notes: [
      {
        line: 242,
        text: 'Two runtimes, two bundles.'
      },
      {
        line: 250,
        text: 'Unit of upload: a module.'
      }
    ],
    code: 'export async function bundle({\n  ctx,\n  dir,\n  entryPoints,\n  generateSourceMaps,\n// …\n  const result = await doEsbuild({\n    ctx,\n    dir,\n    entryPoints,\n    generateSourceMaps,\n    platform,\n    chunksFolder,\n    externalPackages: availableExternalPackages,\n    extraConditions,\n    includeSourcesContent,\n    splitting,\n  });\n  // Some ESBuild errors won\'t show up here, instead crashing in doEsbuild().\n  if (result.errors.length) {\n    const errorMessage = result.errors\n      .map((e) => `esbuild error: ${e.text}`)\n      .join("\\n");\n    return await ctx.crash({\n      exitCode: 1,\n      errorType: "invalid filesystem data",\n      printedMessage: errorMessage,\n    });\n  }\n  for (const warning of result.warnings) {\n    logWarning(chalkStderr.yellow(`esbuild warning: ${warning.text}`));\n  }\n  const sourceMaps = new Map();\n  const modules: Bundle[] = [];\n  const environment = platform === "node" ? "node" : "isolate";\n  for (const outputFile of result.outputFiles) {\n    const relPath = path.relative(path.normalize("out"), outputFile.path);\n    if (path.extname(relPath) === ".map") {\n      sourceMaps.set(relPath, outputFile.text);\n      continue;\n    }\n    const posixRelPath = relPath.split(path.sep).join(path.posix.sep);\n    modules.push({ path: posixRelPath, source: outputFile.text, environment });',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'cli.useNode': {
    id: 'cli.useNode',
    title: "Detecting the 'use node' directive",
    repo: 'get-convex/convex-js',
    path: 'src/bundler/index.ts',
    startLine: 505,
    endLine: 529,
    symbol: 'hasUseNodeDirective',
    lang: 'ts',
    summary: "Files are routed to the Node runtime only if their AST has a top-level 'use node' directive.",
    explain:
      "This is why a 'use node' file may only contain actions: the whole file is bundled for and executed by the Node executor, which doesn't have transactional database access.",
    notes: [
      {
        line: 512,
        text: 'Fast path.'
      },
      {
        line: 527,
        text: 'Real check: a directive prologue.'
      }
    ],
    code: '// A fallback regex in case we fail to parse the AST.\nexport const useNodeDirectiveRegex = /^\\s*("|\')use node("|\');?\\s*$/;\n\nfunction hasUseNodeDirective(ctx: Context, fpath: string): boolean {\n  // Do a quick check for the exact string. If it doesn\'t exist, don\'t\n  // bother parsing.\n  const source = ctx.fs.readUtf8File(fpath);\n  if (source.indexOf("use node") === -1) {\n    return false;\n  }\n\n  // We parse the AST here to extract the "use node" declaration. This is more\n  // robust than doing a regex. We only use regex as a fallback.\n  try {\n    const ast = parseAST(source, {\n      // parse in strict mode and allow module declarations\n      sourceType: "module",\n\n      // esbuild supports jsx and typescript by default. Allow the same plugins\n      // here too.\n      plugins: ["jsx", "typescript"],\n    });\n    return ast.program.directives\n      .map((d) => d.value.value)\n      .includes("use node");',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'cli.push': {
    id: 'cli.push',
    title: 'runComponentsPush: start → wait for schema → finish',
    repo: 'get-convex/convex-js',
    path: 'src/cli/lib/components.ts',
    startLine: 665,
    endLine: 729,
    symbol: 'runComponentsPush',
    lang: 'ts',
    summary:
      'A push is three backend calls: start_push (upload + analyze + codegen), wait for schema/index backfill, finish_push (atomically switch).',
    explain:
      'startPush uploads bundles and definitions; the backend analyzes modules (finding exported functions and validators) and returns what codegen needs. waitForSchema blocks until new indexes are backfilled and existing data is validated against the new schema. finishPush flips the deployment to the new code and schema at once.',
    notes: [
      {
        line: 681,
        text: 'Bundle, upload, analyze, generate types.'
      },
      {
        line: 694,
        text: 'Index backfill and schema validation.'
      },
      {
        line: 728,
        text: 'Atomic switch-over.'
      }
    ],
    code: 'export async function runComponentsPush(\n  ctx: Context,\n  options: PushOptions,\n  configPath: string,\n  projectConfig: ProjectConfig,\n) {\n  const reporter = new Reporter();\n  const pushSpan = Span.root(reporter, "runComponentsPush");\n  pushSpan.setProperty("cli_version", version);\n  const verbose = options.verbose || options.dryRun;\n\n  await ensureHasConvexDependency(ctx, "push");\n\n  const startPushResponse = await pushSpan.enterAsync(\n    "startComponentsPushAndCodegen",\n    (span) =>\n      startComponentsPushAndCodegen(\n        ctx,\n        span,\n        projectConfig,\n        configPath,\n        options,\n      ),\n  );\n  if (!startPushResponse) {\n    return;\n  }\n\n  await pushSpan.enterAsync("waitForSchema", (span) =>\n    waitForSchema(ctx, span, startPushResponse, options),\n  );\n// …\n  const finishPushResponse = await pushSpan.enterAsync("finishPush", (span) =>\n    finishPush(ctx, span, startPushResponse, options),\n  );',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'cli.codegen': {
    id: 'cli.codegen',
    title: '_generated/api: types over a Proxy',
    repo: 'get-convex/convex-js',
    path: 'src/cli/codegen_templates/api.ts',
    startLine: 149,
    endLine: 176,
    symbol: 'apiCodegen',
    lang: 'ts',
    summary: "The generated api object is the runtime anyApi Proxy, cast to a type built from your modules' exports.",
    explain:
      "Codegen emits types only; at runtime api.messages.list is a Proxy that records the path. Types come from `typeof import('../messages')`, which is how end-to-end type safety works without any runtime schema of your functions on the client.",
    notes: [
      {
        line: 156,
        text: 'Runtime value is the generic Proxy.'
      },
      {
        line: 166,
        text: 'Only public functions appear on api.'
      }
    ],
    code: 'const fullApi: ApiFromModules<{\n  ${modulePaths\n    .map(\n      (modulePath) =>\n        `"${importPath(modulePath)}": typeof ${moduleIdentifier(modulePath)},`,\n    )\n    .join("\\n")}\n}> = anyApi as any;\n\n/**\n * A utility for referencing Convex functions in your app\'s public API.\n *\n * Usage:\n * \\`\\`\\`js\n * const myFunctionReference = api.myModule.myFunction;\n * \\`\\`\\`\n */\nexport const api: FilterApi<typeof fullApi, FunctionReference<any, "public">> = anyApi as any;\n\n/**\n * A utility for referencing Convex functions in your app\'s internal API.\n *\n * Usage:\n * \\`\\`\\`js\n * const myFunctionReference = internal.myModule.myFunction;\n * \\`\\`\\`\n */\nexport const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">> = anyApi as any;',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'server.anyApi': {
    id: 'server.anyApi',
    title: 'anyApi: function references are paths',
    repo: 'get-convex/convex-js',
    path: 'src/server/api.ts',
    startLine: 320,
    endLine: 349,
    symbol: 'createApi',
    lang: 'ts',
    summary: "Property access builds a path; asking for the function name yields 'module/path:exportName'.",
    explain:
      "api.messages.list resolves to the string 'messages:list' (that's the udfPath in ModifyQuerySet and Mutation messages). Nothing about your function is bundled into the client.",
    notes: [
      {
        line: 324,
        text: 'Each property access extends the path.'
      },
      {
        line: 338,
        text: 'The udfPath sent over the wire.'
      }
    ],
    code: 'function createApi(pathParts: string[] = []): AnyApi {\n  const handler: ProxyHandler<object> = {\n    get(_, prop: string | symbol) {\n      if (typeof prop === "string") {\n        const newParts = [...pathParts, prop];\n        return createApi(newParts);\n      } else if (prop === functionName) {\n        if (pathParts.length < 2) {\n          const found = ["api", ...pathParts].join(".");\n          throw new Error(\n            `API path is expected to be of the form \\`api.moduleName.functionName\\`. Found: \\`${found}\\``,\n          );\n        }\n        const path = pathParts.slice(0, -1).join("/");\n        const exportName = pathParts[pathParts.length - 1];\n        if (exportName === "default") {\n          return path;\n        } else {\n          return path + ":" + exportName;\n        }\n      } else if (prop === Symbol.toStringTag) {\n        return "FunctionReference";\n      } else {\n        return undefined;\n      }\n    },\n  };\n\n  return new Proxy({}, handler);\n}',
    sha: '322c39518794e588845caee90ee77fad6ebda8ba'
  },
  'sync.wsHandler': {
    id: 'sync.wsHandler',
    title: 'sync_handler: the /api/sync WebSocket route',
    repo: 'get-convex/convex-backend',
    path: 'crates/local_backend/src/subs/mod.rs',
    startLine: 244,
    endLine: 457,
    symbol: 'sync_handler / run_sync_socket',
    lang: 'rust',
    summary: 'Upgrades an HTTP request on /api/sync to a WebSocket and starts one SyncWorker for that socket.',
    explain:
      'Every Convex client opens exactly one WebSocket to /api/sync. The axum handler upgrades it and spawns run_sync_socket, which runs three futures concurrently: one reads client frames, one writes server frames, and one drives the SyncWorker state machine. All per-connection protocol state (query set, identity, versions) therefore lives in a single SyncWorker object owned by that socket.',
    notes: [
      {
        line: 245,
        text: 'One SyncWorker per connection. It owns the query set, identity and StateVersion for this client.'
      },
      {
        line: 263,
        text: 'Receive loop, send loop and the worker run concurrently; if any fails, the socket closes and the client reconnects.'
      },
      {
        line: 441,
        text: 'The HTTP connection becomes a WebSocket here.'
      }
    ],
    code: '    let sync_worker_go = async {\n        let mut sync_worker = SyncWorker::new(\n            st.api.clone(),\n            st.runtime.clone(),\n            host,\n            config.clone(),\n            client_rx,\n            server_tx,\n            on_connect,\n            partition_id?,\n            request_metadata,\n        );\n        let r = sync_worker.go().await;\n        identity_version = Some(sync_worker.identity_version());\n        // Explicit drop for emphasis: dropping triggers send_messages to complete.\n        drop(sync_worker);\n        r\n    };\n\n    let result = try_join!(receive_messages, send_messages, sync_worker_go);\n// …\npub async fn sync_handler(\n    st: RouterState,\n    host: ResolvedHostname,\n    request_metadata: RequestMetadata,\n    client_version: ClientVersion,\n    ws: WebSocketUpgrade,\n    on_connect: Box<dyn FnOnce(SessionId) + Send>,\n) -> Result<impl IntoResponse, HttpResponseError> {\n    let config = new_sync_worker_config(\n        client_version,\n        st.subscription_reconnect_rate_limiter.clone(),\n    )?;\n    // Make a copy of the Sentry scope, which contains the request metadata.\n    let sentry_scope = sentry::configure_scope(move |s| s.clone());\n\n    let upgrade_timer = websocket_upgrade_timer();\n    let hub = sentry::Hub::current();\n    Ok(ws.on_upgrade(move |ws: WebSocket| {\n        upgrade_timer.finish();\n        let monitor = ProdRuntime::task_monitor("sync_socket");\n        monitor.instrument(\n            run_sync_socket(\n                st,\n                host,\n                request_metadata,\n                config,\n                ws,\n                sentry_scope,\n                on_connect,\n            )\n            .bind_hub(hub),\n        )\n    }))\n}',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.worker': {
    id: 'sync.worker',
    title: 'SyncWorker: the per-connection event loop',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/worker.rs',
    startLine: 244,
    endLine: 466,
    symbol: 'SyncWorker::go_inner',
    lang: 'rust',
    summary:
      'The sync worker multiplexes client messages, mutation results, action results and subscription invalidations in one select loop.',
    explain:
      "This is the server half of the sync protocol. Look at the select_biased! arms: an incoming ClientMessage, a finished mutation, a finished action, an invalidated query (from the subscription manager), and a finished transition computation. Mutations go through a queue processed one at a time, which is why one client's mutations execute in order. Every arm that changes data calls schedule_update(), which later computes a new Transition.",
    notes: [
      {
        line: 256,
        text: 'Queue of pending mutations. They are executed one at a time, which gives in-order mutation semantics per client.'
      },
      {
        line: 443,
        text: 'A mutation finished: send MutationResponse, then schedule a query update so the client receives a Transition covering the commit.'
      },
      {
        line: 458,
        text: "Fires when the subscription manager detects that a commit overlapped one of this client's read sets."
      },
      {
        line: 465,
        text: 'A new Transition is ready to send.'
      }
    ],
    code: "pub struct SyncWorker<RT: Runtime> {\n    api: Arc<dyn ApplicationApi>,\n    config: SyncWorkerConfig,\n    rt: RT,\n    state: SyncState,\n    host: ResolvedHostname,\n\n    rx: mpsc::UnboundedReceiver<(ClientMessage, tokio::time::Instant)>,\n    tx: SingleFlightSender,\n\n    // Queue of pending functions or mutations. For time being, we only execute\n    // a single one since this is less error prone model for the developer.\n    mutation_futures: Buffered<ReceiverStream<BoxFuture<'static, anyhow::Result<ServerMessage>>>>,\n    mutation_sender: mpsc::Sender<BoxFuture<'static, anyhow::Result<ServerMessage>>>,\n    pending_mutation_operations: usize,\n\n    action_futures: FuturesUnordered<BoxFuture<'static, anyhow::Result<ServerMessage>>>,\n\n    transition_future: Option<Fuse<BoxFuture<'static, anyhow::Result<TransitionState>>>>,\n// …\n    async fn go_inner(&mut self) -> anyhow::Result<()> {\n        let mut ping_timeout = self.rt.wait(HEARTBEAT_INTERVAL);\n        let mut pending = future::pending().boxed().fuse();\n        let mut unavailable_retry_pending = future::pending().boxed().fuse();\n\n        // Create a new subscription client for every sync socket. Thus we don't require\n        // the subscription client to auto-recover on connection failures.\n        let subscription_client: Arc<dyn SubscriptionClient> =\n            self.api.subscription_client(&self.host).await?.into();\n\n        // Starts off as a future that is never ready, as there's no identity that may\n        // expire.\n        'top: loop {\n            self.state.validate()?;\n            let maybe_response = select_biased! {\n                message = self.rx.recv().fuse() => {\n                    let (message, received_time) = match message {\n                        Some(m) => m,\n                        None => break 'top,\n                    };\n                    self.handle_message(message).await?;\n                    let delay = self.rt.monotonic_now() - received_time;\n                    metrics::log_process_client_message_delay(self.partition_id, delay);\n                    None\n                },\n                // TODO(presley): If I swap this with futures below, tests break.\n                // We need to provide a guarantee that we can't transition to a\n                // timestamp past a pending mutation or otherwise optimistic updates\n                // might be flaky. To do that, we need to behave differently if we\n                // have pending operation future or not.\n                result = self.mutation_futures.next().fuse() => {\n                    let message = match result {\n                        Some(m) => {\n                            self.pending_mutation_operations -= 1;\n                            m?\n                        },\n                        None => panic!(\"mutation_futures sender dropped prematurely\"),\n                    };\n                    self.schedule_update();\n                    Some(message)\n                },\n                result = self.action_futures.select_next_some() => {\n                    self.schedule_update();\n                    Some(result?)\n                },\n                result = self.state.next_invalidated_query().fuse() => {\n                    let _ = result?;\n                    self.schedule_update();\n                    None\n                },\n                transition_state = self.transition_future.as_mut().unwrap_or(&mut pending) => {\n                    self.transition_future = None;\n                    Some(self.finish_update_queries(transition_state?)?)\n                },",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.state': {
    id: 'sync.state',
    title: 'SyncState: query set, versions, subscriptions',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/state.rs',
    startLine: 112,
    endLine: 163,
    symbol: 'SyncState',
    lang: 'rust',
    summary:
      'Holds everything the server knows about one client: its queries, current StateVersion, identity and one invalidation future per query.',
    explain:
      'The doc comment is the clearest description of the sync engine in the codebase. A StateVersion (query set version + timestamp + identity version) implies a set of queries, and each query has a subscription valid at that timestamp. The subscription worker moves subscriptions forward while they stay valid and completes an invalidation future when a commit overlaps one.',
    notes: [
      {
        line: 113,
        text: 'The whole protocol state is described by a StateVersion.'
      },
      {
        line: 141,
        text: 'The version last sent to the client in a Transition.'
      },
      {
        line: 142,
        text: "One future per query; it resolves when a write overlaps that query's read set."
      },
      {
        line: 163,
        text: 'Auth identity for this connection. Changing it reruns all queries.'
      }
    ],
    code: "///\n/// Fundamentally, the state is determined by the current `StateVersion`, which\n/// specifies a query set version and a timestamp.\n///\n/// The query set version implies a set of `Query`s, stored under the `query`\n/// field of `SyncedQuery`.\n///\n/// The timestamp, then, implies a `Subscription` for each query, which is\n/// managed by the subscription worker. The subscription worker processes the\n/// commit log, updates subscriptions' timestamps forward when they continue to\n/// be valid, and completes the invalidation future when there's an overlap. A\n/// handle to this invalidation future is stored within `invalidation_future`.\n///\n/// In steady state, both `subscription` and `invalidation_future` must be\n/// `Some` for each query, and `SyncState::validate` checks this invariant. This\n/// invariant can be temporarily broken when a query's subscription completes,\n/// its invalidation future spuriously completes, or a new query is added.\n///\n/// We fix up queries that don't have a subscription by first finding them with\n/// `SyncState::need_fetch`, running their UDF, and then initializing the\n/// subscription with `SyncState::complete_fetch`. We fix up queries that don't\n/// have an invalidation future with `SyncState::fill_subscriptions`.\n///\n/// The general idea here is that the state \"self describes\" what work needs to\n/// be done next.\npub struct SyncState {\n    // ID for the current session. Will be None for old clients that connect\n    // without specifying a session ID.\n    session_id: Option<SessionId>,\n    current_version: StateVersion,\n    invalidation_futures:\n        FuturesUnordered<BoxFuture<'static, Result<anyhow::Result<QueryId>, Aborted>>>,\n    queries: BTreeMap<QueryId, SyncedQuery>,\n    /// Queries being computed for the next transition.\n    in_progress_queries: BTreeMap<QueryId, Query>,\n\n    // If this is true, it means we have invalidated but have not yet refilled\n    // some query subscription. `next_invalidated_query` blocks forever until\n    // `fill_invalidation_futures` is called to recreate the subscriptions.\n    refill_needed: bool,\n\n    /// Updates to the query set and identity requested by the\n    /// client since the last transition began computing.\n    /// These are emptied before computing a new transition.\n    pending_query_updates: Vec<QuerySetModification>,\n    /// These are the query set version and identity according to the client.\n    received_client_version: ClientVersion,\n\n    partition_id: u64,\n\n    auth_token: AuthenticationToken,\n    identity: Identity,",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.beginUpdate': {
    id: 'sync.beginUpdate',
    title: 'begin_update_queries: picking the new timestamp',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/worker.rs',
    startLine: 947,
    endLine: 1012,
    symbol: 'SyncWorker::begin_update_queries',
    lang: 'rust',
    summary:
      'Starts computing the next Transition: applies query set changes, takes subscriptions and picks one new timestamp for all queries.',
    explain:
      'All queries of a client are brought to the same new_ts, the latest timestamp the database knows about. That is how every useQuery on a page reflects one consistent snapshot. The query set version only changes when the client sends ModifyQuerySet. An identity change throws away all subscriptions, so every query reruns under the new user.',
    notes: [
      {
        line: 955,
        text: 'New auth token or user: every subscription is dropped and every query reruns.'
      },
      {
        line: 968,
        text: 'Apply the Add/Remove modifications from ModifyQuerySet messages.'
      },
      {
        line: 1007,
        text: 'One timestamp for the whole transition, so all queries are mutually consistent.'
      },
      {
        line: 1012,
        text: 'The StateVersion sent to the client: {querySet, ts, identity}.'
      }
    ],
    code: "        let timer = metrics::update_queries_timer(self.partition_id);\n        let current_version = self.state.current_version();\n\n        let (modifications, new_query_version, new_identity_version) =\n            self.state.take_modifications();\n\n        let mut identity_version = current_version.identity;\n        let identity_changed = new_identity_version > identity_version;\n        if identity_changed {\n            // If the identity version has changed, invalidate all existing tokens.\n            // TODO(CX-737): Don't invalidate queries that don't examine auth state.\n            // TODO(CX-737): Don't invalidate the queries if the User the is the same\n            // only with refreshed token. This is a bit tricky because:\n            // - We need to prove that query does not depend on token issue/expiration time.\n            // - We need to make rpc to backend to compare the properties since Usher can't\n            // validate auth tokens. Alternatively, we make Usher be able to validate tokens\n            // long term.\n            self.state.take_subscriptions();\n            identity_version = new_identity_version;\n        }\n\n        // Step 1: Add or remove queries from our query set.\n        let mut state_modifications = BTreeMap::new();\n        for modification in modifications {\n            match modification {\n                QuerySetModification::Add(query) => {\n                    self.state.insert(query)?;\n                },\n                QuerySetModification::Remove { query_id } => {\n                    self.state.remove(query_id)?;\n                    state_modifications\n                        .insert(query_id, StateModification::QueryRemoved { query_id });\n                },\n            }\n        }\n\n        // Step 2: Take all remaining subscriptions.\n        let remaining_subscriptions = self.state.take_subscriptions();\n\n        // Step 3: Refresh subscriptions up to new_ts and run queries which\n        // subscriptions are no longer current.\n        let api = self.api.clone();\n        let rt = self.rt.clone();\n        let need_fetch: Vec<_> = self.state.need_fetch().collect();\n        let host = self.host.clone();\n        let client_version = self.config.client_version.clone();\n        let partition_id = self.partition_id;\n        let request_metadata = self.request_metadata.clone();\n        let mut backoff = Backoff::new(\n            *SYNC_WORKER_UPDATE_QUERIES_RETRY_INITIAL_BACKOFF_MS,\n            *SYNC_WORKER_UPDATE_QUERIES_RETRY_MAX_BACKOFF_SECS,\n        );\n        Ok(async move {\n            loop {\n                // Always transition to the latest timestamp. In the future,\n                // when we have Sync Worker running on the edge, we can remove this\n                // call by making self.update_scheduled to be a Option<Timestamp>,\n                // and set it accordingly based on the operation that triggered the\n                // Transition. We would choose the latest timestamp available at\n                // the edge for the initial sync.\n                let new_ts = *api.latest_timestamp(&host, RequestId::new()).await?;\n                let new_version = StateVersion {\n                    ts: new_ts,\n                    // We only bump the query set version when the client modifies\n                    // the query set\n                    query_set: new_query_version,",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.runQuery': {
    id: 'sync.runQuery',
    title: 'run_update_queries: reuse or rerun each query',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/worker.rs',
    startLine: 1097,
    endLine: 1160,
    symbol: 'SyncWorker::run_update_queries',
    lang: 'rust',
    summary: 'For each query, either extend its existing subscription to new_ts or rerun the function at new_ts.',
    explain:
      'This is the "run fn" hop from the sync worker to the function runner. extend_validity asks the subscription layer whether any write between the old timestamp and new_ts touched the query\'s read set. If none did, the old result stays valid and nothing is sent. Otherwise the query reruns via execute_public_query pinned to ExecuteQueryTimestamp::At(new_ts).',
    notes: [
      {
        line: 1100,
        text: 'Can the previous result be proven still correct at new_ts? Valid means no overlapping writes.'
      },
      {
        line: 1104,
        text: "A commit touched this query's read set: rerun needed."
      },
      {
        line: 1123,
        text: 'Still valid: no recomputation, no data sent for this query.'
      },
      {
        line: 1150,
        text: 'The query runs at exactly this snapshot timestamp.'
      }
    ],
    code: '                async move {\n                    LocalSpan::add_property(|| ("udf_path", query.udf_path.to_string()));\n                    let subscription_state = match current_subscription {\n                        Some(subscription) => match subscription.extend_validity(new_ts).await {\n                            Ok(SubscriptionValidity::Valid) => {\n                                SubscriptionState::Reusable(subscription)\n                            },\n                            Ok(SubscriptionValidity::Invalid { invalid_ts }) => {\n                                metrics::log_query_invalidated(partition_id, invalid_ts, new_ts);\n                                SubscriptionState::NeedsRerun(QueryInvocation::Invalidated)\n                            },\n                            Err(error) if is_recoverable_subscription_stream_failure(&error) => {\n                                return Ok(UpdateQueryOutcome::RecoverableFailure(error));\n                            },\n                            Err(error) => return Err(error),\n                        },\n                        None if has_run_before && identity_changed => {\n                            SubscriptionState::NeedsRerun(QueryInvocation::IdentityChange)\n                        },\n                        None if has_run_before => {\n                            SubscriptionState::NeedsRerun(QueryInvocation::Invalidated)\n                        },\n                        None => SubscriptionState::NeedsRerun(QueryInvocation::Fresh),\n                    };\n                    let (query_result, subscription) = match subscription_state {\n                        SubscriptionState::Reusable(subscription) => {\n                            (QueryResult::Refresh, Some(subscription))\n                        },\n                        SubscriptionState::NeedsRerun(invocation) => {\n                            // We failed to refresh the subscription or it was invalid to start\n                            // with. Rerun the query.\n                            let caller = FunctionCaller::SyncWorker(client_version);\n\n                            // This query run might have been triggered due to invalidation\n                            // of a subscription. The sync worker is effectively the owner\n                            // of the query so we do not want to re-use the original query\n                            // request id.\n                            let mut backoff = Backoff::new(\n                                *SYNC_WORKER_QUERY_RETRY_INITIAL_BACKOFF_MS,\n                                *SYNC_WORKER_QUERY_RETRY_MAX_BACKOFF_SECS,\n                            );\n                            let udf_return_result = loop {\n                                let request_context =\n                                    RequestContext::new(RequestId::new(), request_metadata.clone());\n                                let result = match query.component_path {\n                                    None => {\n                                        api.execute_public_query(\n                                            &host,\n                                            request_context,\n                                            identity_.clone(),\n                                            ExportPath::from(query.udf_path.clone().canonicalize()),\n                                            query.args.clone(),\n                                            caller.clone(),\n                                            ExecuteQueryTimestamp::At(new_ts),\n                                            query.journal.clone(),\n                                            Some(invocation),\n                                        )\n                                        .await\n                                    },\n                                    Some(ref p) => {\n                                        let path = Self::parse_admin_component_path(\n                                            p,\n                                            &query.udf_path,\n                                            &identity_,',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.transition': {
    id: 'sync.transition',
    title: 'finish_update_queries: building the Transition',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/worker.rs',
    startLine: 1255,
    endLine: 1316,
    symbol: 'SyncWorker::finish_update_queries',
    lang: 'rust',
    summary:
      'Collects the rerun results, refills subscriptions and builds the ServerMessage::Transition sent to the client.',
    explain:
      'Only queries whose result actually changed produce a modification (QueryUpdated, QueryFailed or QueryRemoved). The worker then advances its version and sends one Transition from start_version to end_version. The client applies it atomically, which is why React never shows half old and half new data.',
    notes: [
      {
        line: 1273,
        text: 'Stores the new result and subscription. Returns None if the value did not change.'
      },
      {
        line: 1303,
        text: 'Re-arm invalidation watching for every query.'
      },
      {
        line: 1306,
        text: 'The server now considers the client to be at new_version.'
      },
      {
        line: 1307,
        text: 'The message the client receives: start_version → end_version plus modifications.'
      }
    ],
    code: '    fn finish_update_queries(\n        &mut self,\n        TransitionState {\n            udf_results,\n            mut state_modifications,\n            current_version,\n            new_version,\n            timer,\n            temporarily_unavailable,\n        }: TransitionState,\n    ) -> anyhow::Result<ServerMessage> {\n        for (query_id, result, subscription) in udf_results {\n            match result {\n                QueryResult::Rerun {\n                    result,\n                    log_lines,\n                    journal,\n                } => {\n                    let modification = self.state.complete_fetch(\n                        query_id,\n                        result,\n                        log_lines,\n                        journal,\n                        subscription,\n                    )?;\n                    let Some(modification) = modification else {\n                        continue;\n                    };\n                    state_modifications.insert(query_id, modification);\n                },\n                QueryResult::Refresh => {\n                    self.state.refill_subscription(query_id, subscription)?;\n                },\n                QueryResult::TemporarilyUnavailable => {\n                    anyhow::bail!(\n                        "No QueryResult::TemporarilyUnavailable should have a udf result and \\\n                         subscription"\n                    )\n                },\n            }\n        }\n\n        if temporarily_unavailable {\n            self.schedule_unavailable_query_retry();\n        }\n\n        // Resubscribe for queries that don\'t have an active invalidation\n        // future.\n        self.state.fill_invalidation_futures()?;\n\n        // Step 6: Send our transition to the client and update our version.\n        self.state.advance_version(new_version)?;\n        let transition = ServerMessage::Transition {\n            start_version: current_version,\n            end_version: new_version,\n            modifications: state_modifications.into_values().collect(),\n            client_clock_skew: self.client_clock_skew,\n            server_ts: None,\n        };\n        timer.finish();\n        metrics::log_query_set_size(self.partition_id, self.state.num_queries());\n        // Only retain timers for queries that haven\'t been updated yet. Finish the',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'sync.mutation': {
    id: 'sync.mutation',
    title: 'Handling a Mutation message',
    repo: 'get-convex/convex-backend',
    path: 'crates/sync/src/worker.rs',
    startLine: 664,
    endLine: 752,
    symbol: 'SyncWorker::handle_message',
    lang: 'rust',
    summary:
      'Turns a client Mutation message into an execute_public_mutation call and replies with MutationResponse carrying the commit timestamp.',
    explain:
      'The mutation is tagged with (session_id, request_id) so a retried send after a reconnect is executed at most once. The response carries ts, the commit timestamp. The client keeps the mutation promise pending until it receives a Transition whose end_version.ts is at least that ts, which gives read-your-writes.',
    notes: [
      {
        line: 673,
        text: 'Session + request id: lets the backend deduplicate a mutation resent after reconnect.'
      },
      {
        line: 707,
        text: 'Runs the mutation (with OCC retries) inside the application layer.'
      },
      {
        line: 741,
        text: 'Commit timestamp. The client waits for a Transition at or past this ts before resolving.'
      },
      {
        line: 748,
        text: 'Failed mutations commit nothing, so there is no timestamp.'
      }
    ],
    code: '            ClientMessage::Mutation {\n                request_id,\n                udf_path,\n                args,\n                component_path,\n            } => {\n                log_mutation_args_size(self.partition_id, args.get().len());\n                let identity = self.revalidate_identity().await?;\n                let mutation_identifier =\n                    self.state.session_id().map(|id| SessionRequestIdentifier {\n                        session_id: id,\n                        request_id,\n                    });\n// …\n                    rt.with_timeout("mutation", SYNC_WORKER_PROCESS_TIMEOUT, async move {\n                        timer.finish();\n                        let request_context =\n                            RequestContext::new(server_request_id, request_metadata);\n                        let result = match component_path {\n                            None => {\n                                api.execute_public_mutation(\n                                    &host,\n                                    request_context,\n                                    identity,\n                                    ExportPath::from(udf_path.canonicalize()),\n                                    args,\n                                    caller,\n                                    mutation_identifier,\n                                    Some(mutation_queue_size),\n                                )\n                                .in_span(root)\n                                .await?\n                            },\n                            Some(ref p) => {\n                                let path =\n                                    Self::parse_admin_component_path(p, &udf_path, &identity)?;\n                                api.execute_admin_mutation(\n                                    &host,\n                                    request_context,\n                                    identity,\n                                    path,\n                                    args,\n                                    caller,\n                                    mutation_identifier,\n                                    Some(mutation_queue_size),\n                                )\n                                .in_span(root)\n                                .await?\n                            },\n                        };\n                        let response = match result {\n                            Ok(udf_return) => ServerMessage::MutationResponse {\n                                request_id,\n                                result: Ok(udf_return.value),\n                                ts: Some(udf_return.ts),\n                                log_lines: udf_return.log_lines.into(),\n                            },\n                            Err(RedactedMutationError { error, log_lines }) => {\n                                ServerMessage::MutationResponse {\n                                    request_id,\n                                    result: Err(error.into_error_payload()),\n                                    ts: None,\n                                    log_lines: log_lines.into(),\n                                }\n                            },\n                        };',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'application.mutation': {
    id: 'application.mutation',
    title: 'The mutation OCC retry loop',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/application_function_runner/mod.rs',
    startLine: 948,
    endLine: 1110,
    symbol: 'ApplicationFunctionRunner::retry_mutation',
    lang: 'rust',
    summary:
      'Begins a transaction, runs the mutation, tries to commit, and on an OCC conflict waits and runs the whole function again.',
    explain:
      'This loop is why you never write retry logic for mutations. Each attempt begins a fresh transaction at a new snapshot, runs your JS from the top, and asks the committer to commit. If commit fails with occ_info, the loop backs off, waits until the conflicting write is visible, and repeats. Your function body may run several times per call, which is why queries and mutations must be deterministic and free of side effects.',
    notes: [
      {
        line: 970,
        text: 'New transaction at the latest snapshot for every attempt.'
      },
      {
        line: 978,
        text: 'If this (session, request) already committed, return the stored result instead of rerunning.'
      },
      {
        line: 1077,
        text: 'Hand the read set and write set to the committer.'
      },
      {
        line: 1097,
        text: 'OCC conflict: some write after our snapshot overlapped our read set.'
      },
      {
        line: 1109,
        text: 'Wait until the conflicting write is visible before retrying so the retry sees it.'
      }
    ],
    code: '\n        let mut backoff = Backoff::new(\n            *UDF_EXECUTOR_OCC_INITIAL_BACKOFF,\n            *UDF_EXECUTOR_OCC_MAX_BACKOFF,\n        );\n        let mut file_storage_backoff = Backoff::new(\n            *UDF_FILE_STORAGE_INITIAL_BACKOFF,\n            *UDF_FILE_STORAGE_MAX_BACKOFF,\n        );\n\n        loop {\n            let occ_retry_count = backoff.failures() as usize;\n            let mutation_retry_count = occ_retry_count + file_storage_backoff.failures() as usize;\n            let usage_tracker = FunctionUsageTracker::new();\n\n            // Note that we use different context for every mutation attempt.\n            // This so every JS function run gets a different executionId.\n            let context = ExecutionContext::new(request_context.clone(), &caller);\n\n            let start = self.runtime.monotonic_now();\n            let mut tx = self\n                .database\n                .begin_with_usage(identity.clone(), usage_tracker.clone())\n                .await?;\n            let pause_client = self.runtime.pause_client();\n            pause_client.wait("retry_mutation_loop_start").await;\n            let identity = tx.inert_identity();\n\n            // Return the previous execution\'s result if the mutation was committed already.\n            if let Some(result) = self\n                .check_mutation_status(&mut tx, &mutation_identifier)\n                .await?\n            {\n                return Ok(result);\n            }\n\n// …\n\n            // Attempt to commit the transaction and log an error if commit failed,\n            // even if it was an OCC error. We may decide later to suppress OCC\n            // errors from the log.\n            let result = match self\n                .database\n                .commit_with_write_source(tx, write_source.clone())\n                .await\n            {\n                Ok(ts) => Ok(MutationReturn {\n                    // The commit timestamp is known now, so unresolved commit\n                    // timestamps in the return value resolve to it, matching\n                    // the committer\'s resolution of the transaction\'s writes.\n                    value: value.resolve_commit_ts(i64::from(ts))?,\n                    log_lines,\n                    ts,\n                }),\n                Err(e) => {\n                    if e.is_deterministic_user_error() {\n                        let js_error = JsError::from_error(e);\n                        outcome.result = Err(js_error.clone());\n                        Err(MutationError {\n                            error: js_error,\n                            log_lines,\n                        })\n                    } else {\n                        if let Some(occ_info) = e.occ_info()\n                            && (backoff.failures() as usize) < *UDF_EXECUTOR_OCC_MAX_RETRIES\n                        {\n                            let sleep = backoff.fail(&mut self.runtime.rng());\n                            tracing::warn!(\n                                "Optimistic concurrency control failed ({e}), retrying \\\n                                 {write_source:?} after {sleep:?}",\n                            );\n                            self.runtime.wait(sleep).await;\n                            if let Some(write_ts_raw) = e.occ_write_ts()\n                                && let Ok(write_ts) = Timestamp::try_from(write_ts_raw)\n                            {\n                                self.database.wait_for_write_ts(write_ts).await;\n                            }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'application.idempotency': {
    id: 'application.idempotency',
    title: 'check_mutation_status: exactly-once mutations',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/application_function_runner/mod.rs',
    startLine: 2080,
    endLine: 2111,
    symbol: 'check_mutation_status',
    lang: 'rust',
    summary: 'Looks up whether a (session_id, request_id) mutation already committed and returns its stored result.',
    explain:
      "When a WebSocket drops after a mutation committed but before the response arrived, the client resends it on reconnect. The result was recorded in the same transaction as the mutation's writes, so this lookup is transactionally consistent: either the mutation committed with its record, or neither happened.",
    notes: [
      {
        line: 2089,
        text: 'Look up the record written by an earlier successful attempt.'
      },
      {
        line: 2095,
        text: 'Skip re-execution and replay the stored result.'
      },
      {
        line: 2099,
        text: "The record commits atomically with the mutation's own writes."
      }
    ],
    code: '    async fn check_mutation_status(\n        &self,\n        tx: &mut Transaction<RT>,\n        mutation_identifier: &Option<SessionRequestIdentifier>,\n    ) -> anyhow::Result<Option<Result<MutationReturn, MutationError>>> {\n        let Some(identifier) = mutation_identifier else {\n            return Ok(None);\n        };\n        let mutation_status = SessionRequestModel::new(tx)\n            .get_session_request_record(identifier, Identity::system())\n            .await?;\n        let result = match mutation_status {\n            Some((ts, SessionRequestOutcome::Mutation { result, log_lines })) => {\n                let age = tx.begin_timestamp().secs_since_f64(ts);\n                tracing::info!(\n                    "Mutation already executed {age:.3}s ago so skipping {:?}",\n                    identifier\n                );\n                log_mutation_already_committed(age);\n                // Sessions are recorded transactionally in mutations so can use the same commit\n                // ts.\n                Ok(MutationReturn {\n                    value: result.resolve_commit_ts(i64::from(ts))?,\n                    log_lines,\n                    ts,\n                })\n            },\n            None => return Ok(None),\n        };\n        Ok(Some(result))\n    }\n',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'application.query': {
    id: 'application.query',
    title: 'run_query_at_ts: queries go through the cache',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/application_function_runner/mod.rs',
    startLine: 2023,
    endLine: 2052,
    symbol: 'run_query_at_ts_inner',
    lang: 'rust',
    summary: 'Entry point for executing a query at a timestamp; it always goes through the query cache manager.',
    explain:
      'There is no "uncached" path for sync worker queries: the cache manager either returns a cached result proven valid at ts or runs the function. That is how many clients subscribed to the same query with the same args share one execution.',
    notes: [
      {
        line: 2035,
        text: 'System functions need admin or system identity.'
      },
      {
        line: 2042,
        text: 'All query executions go through the cache.'
      },
      {
        line: 2048,
        text: 'The snapshot timestamp the result must be valid at.'
      }
    ],
    code: '    #[fastrace::trace]\n    async fn run_query_at_ts_inner(\n        &self,\n        request_context: RequestContext,\n        path: PublicFunctionPath,\n        args: SerializedArgs,\n        identity: Identity,\n        ts: Timestamp,\n        journal: Option<QueryJournal>,\n        caller: FunctionCaller,\n        invocation: QueryInvocation,\n    ) -> anyhow::Result<QueryReturn> {\n        if path.is_system() && !(identity.is_admin() || identity.is_system()) {\n            anyhow::bail!(unauthorized_error("query"));\n        }\n        let start = self.runtime.monotonic_now();\n        let context = ExecutionContext::new(request_context.clone(), &caller);\n        let usage_tracker = FunctionUsageTracker::new();\n        let result = self\n            .cache_manager\n            .get(\n                request_context,\n                path.clone(),\n                args.clone(),\n                identity.clone(),\n                ts,\n                journal,\n                caller.clone(),\n                usage_tracker.clone(),\n                invocation,',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'cache.udf': {
    id: 'cache.udf',
    title: 'Query cache: key and validation',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/cache/mod.rs',
    startLine: 251,
    endLine: 790,
    symbol: 'StoredCacheKey / validate_cache_result',
    lang: 'rust',
    summary:
      'Caches query results keyed by function path, args and (only if read) identity, and revalidates them against the write log.',
    explain:
      'The cache key includes identity only if the query read ctx.auth, so public queries are shared across all users. A cached result holds a Token (read set plus timestamp). To serve it at a newer ts, refresh_token checks the write log for overlapping writes in between, the same check the committer uses for OCC.',
    notes: [
      {
        line: 256,
        text: 'None if the query never read ctx.auth: the result is shared by all users.'
      },
      {
        line: 302,
        text: 'The timestamp the result was computed at.'
      },
      {
        line: 303,
        text: 'The read set plus timestamp used to prove the result is still valid.'
      },
      {
        line: 780,
        text: 'Was anything written into this read set between original_ts and ts?'
      }
    ],
    code: 'pub struct StoredCacheKey {\n    tenant_id: QueryCacheTenantId,\n    path: PublicFunctionPath,\n    args: SerializedArgs,\n    // None means that the query did not read `ctx.auth`.\n    identity: Option<IdentityCacheKey>,\n    journal: QueryJournal,\n    allowed_visibility: AllowedVisibility,\n}\n// …\nstruct CacheResult {\n    outcome: Arc<UdfOutcome>,\n    original_ts: Timestamp,\n    token: Token,\n    visibility_info: Option<VisibilityInfo>,\n}\n// …\n    async fn validate_cache_result(\n        &self,\n        key: &StoredCacheKey,\n        ts: Timestamp,\n        mut result: CacheResult,\n    ) -> anyhow::Result<Option<CacheResult>> {\n        if ts < result.original_ts {\n            // If the cached value is newer than the requested timestamp,\n            // we have to re-execute the UDF.\n            log_validate_ts_too_old();\n            return Ok(None);\n        }\n        result.token = match self.database.refresh_token(result.token, ts).await? {\n            Ok(t) => t,\n            Err(_invalid_ts) => {\n                tracing::debug!(\n                    "Couldn\'t refresh cache entry from {} to {}, retrying...",\n                    result.original_ts,\n                    ts\n                );\n                self.cache.remove_ready(key, result.original_ts);\n                log_validate_refresh_failed();\n                return Ok(None);',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'runner.functionRunner': {
    id: 'runner.functionRunner',
    title: 'FunctionRunner trait',
    repo: 'get-convex/convex-backend',
    path: 'crates/function_runner/src/lib.rs',
    startLine: 86,
    endLine: 106,
    symbol: 'trait FunctionRunner',
    lang: 'rust',
    summary:
      'The interface the application uses to run a function at a snapshot timestamp and get back its writes and outcome.',
    explain:
      'run_function takes a timestamp and identity and returns an optional FunctionFinalTransaction (reads and writes) plus the outcome. The application layer then hands that transaction to the committer. In Convex Cloud the function runner can be a separate service from the database; self-hosted it runs in process.',
    notes: [
      {
        line: 93,
        text: 'Snapshot timestamp the function reads at.'
      },
      {
        line: 94,
        text: 'Writes already made in this transaction (for nested calls).'
      },
      {
        line: 102,
        text: 'The read set and write set to commit.'
      }
    ],
    code: "#[async_trait]\npub trait FunctionRunner<RT: Runtime>: Send + Sync + 'static {\n    async fn run_function(\n        &self,\n        udf_type: UdfType,\n        udf_runtime: Option<UdfRuntime>,\n        identity: Identity,\n        ts: RepeatableTimestamp,\n        existing_writes: FunctionWrites,\n        log_line_sender: Option<mpsc::UnboundedSender<LogLine>>,\n        function_metadata: Option<FunctionMetadata>,\n        http_action_metadata: Option<HttpActionMetadata>,\n        default_system_env_vars: BTreeMap<EnvVarName, EnvVarValue>,\n        in_memory_index_last_modified: BTreeMap<IndexId, Timestamp>,\n        context: ExecutionContext,\n    ) -> anyhow::Result<(\n        Option<FunctionFinalTransaction>,\n        FunctionOutcome,\n        FunctionUsageStats,\n    )>;\n",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'isolate.v8': {
    id: 'isolate.v8',
    title: 'Isolate: a V8 isolate owned by Rust',
    repo: 'get-convex/convex-backend',
    path: 'crates/isolate/src/isolate.rs',
    startLine: 75,
    endLine: 213,
    symbol: 'Isolate::new',
    lang: 'rust',
    summary:
      'Creates a V8 isolate through rusty_v8 with memory limits, no dynamic import, no Atomics.wait and explicit microtasks.',
    explain:
      'A V8 isolate is an independent JS heap with its own garbage collector, created inside the backend process. Rust creates it, sets a heap limit callback (out-of-memory kills only that isolate), blocks dynamic import, and controls when microtasks run. Node is not involved: there is no process, no libuv event loop and no Node APIs, only what Rust exposes as ops.',
    notes: [
      {
        line: 77,
        text: 'The rusty_v8 isolate handle owned by Rust.'
      },
      {
        line: 174,
        text: 'The Convex UDF runtime JS is loaded from a snapshot.'
      },
      {
        line: 192,
        text: 'Dynamic import() is rejected.'
      },
      {
        line: 197,
        text: 'Rust decides when promise callbacks run, so it controls the async scheduling of your function.'
      },
      {
        line: 208,
        text: 'Out-of-memory terminates only this function, not the backend.'
      }
    ],
    code: "pub struct Isolate<RT: Runtime> {\n    rt: RT,\n    v8_isolate: ManuallyDrop<v8::OwnedIsolate>,\n    handle: ExecutionHandle,\n    // Typically, the user timeout is configured based on environment. This\n    // allows us to set an upper bound to it that we use for tests.\n    max_user_timeout: Option<Duration>,\n    // The heap limit callback takes ownership of this `Box` allocation, which\n    // we reclaim after removing the callback.\n    heap_ctx_ptr: *mut HeapContext,\n    array_buffer_memory_limit: Arc<ArrayBufferMemoryLimit>,\n    max_user_heap_size: usize,\n\n    created: tokio::time::Instant,\n}\n// …\nimpl<RT: Runtime> Isolate<RT> {\n    pub fn new(rt: RT, max_user_timeout: Option<Duration>, max_user_heap_size: usize) -> Self {\n        let _timer = create_isolate_timer();\n        let (array_buffer_memory_limit, array_buffer_allocator) =\n            crate::array_buffer_allocator::limited_array_buffer_allocator(\n                *ISOLATE_MAX_ARRAY_BUFFER_TOTAL_SIZE,\n            );\n        let mut v8_isolate = crate::udf_runtime::create_isolate_with_udf_runtime(\n            v8::CreateParams::default().array_buffer_allocator(array_buffer_allocator),\n            max_user_heap_size,\n        );\n\n        // Tells V8 to capture current stack trace when uncaught exception occurs and\n        // report it to the message listeners. The option is off by default.\n        v8_isolate.set_capture_stack_trace_for_uncaught_exceptions(\n            true, // capture\n            10,   // frame_limit\n        );\n\n        // This specifies the callback called by the upcoming import.meta language\n        // feature to retrieve host-defined meta data for a module.\n        v8_isolate.set_host_initialize_import_meta_object_callback(Self::import_meta_callback);\n\n        // This specifies the callback called by the upcoming dynamic import() language\n        // feature to load modules.\n        v8_isolate.set_host_import_module_dynamically_callback(Self::error_dynamic_import_callback);\n\n        // Disallow synchronous `Atomics.wait`.\n        v8_isolate.set_allow_atomics_wait(false);\n\n        v8_isolate.set_microtasks_policy(v8::MicrotasksPolicy::Explicit);\n\n        let handle = ExecutionHandle::new(v8_isolate.thread_safe_handle());\n\n        // Pass ownership of the HeapContext struct to the heap limit callback, which\n        // we'll take back in the `Isolate`'s destructor.\n        let heap_context = Box::new(HeapContext {\n            handle: handle.clone(),\n            callback_count: AtomicU32::new(0),\n        });\n        let heap_ctx_ptr = Box::into_raw(heap_context);\n        v8_isolate.add_near_heap_limit_callback(\n            near_heap_limit_callback,\n            heap_ctx_ptr as *mut ffi::c_void,\n        );\n\n        v8_isolate.add_gc_prologue_callback(",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'isolate.client': {
    id: 'isolate.client',
    title: 'IsolateClient and the isolate scheduler',
    repo: 'get-convex/convex-backend',
    path: 'crates/isolate/src/client.rs',
    startLine: 630,
    endLine: 1170,
    symbol: 'IsolateClient::execute_udf',
    lang: 'rust',
    summary:
      'Sends a UDF request (transaction, seed, timestamp) to a pool of isolate worker threads and awaits the transaction back.',
    explain:
      'Note that the Transaction itself is moved into the isolate request and returned with the outcome. The scheduler keeps a pool of workers and prefers reusing a worker last used by the same client (deployment), so its module cache is warm.',
    notes: [
      {
        line: 634,
        text: 'The database transaction travels with the request; syscalls read and write through it.'
      },
      {
        line: 638,
        text: 'Seed for Math.random, chosen outside the isolate.'
      },
      {
        line: 639,
        text: 'The fixed time Date.now() will return.'
      },
      {
        line: 1164,
        text: 'Idle workers per client, most recently used first, to reuse warm caches.'
      }
    ],
    code: '    pub async fn execute_udf(\n        &self,\n        udf_type: UdfType,\n        path_and_args: ValidatedPathAndArgs,\n        transaction: Transaction<RT>,\n        journal: QueryJournal,\n        context: ExecutionContext,\n        environment_data: EnvironmentData<RT>,\n        rng_seed: [u8; 32],\n        unix_timestamp: UnixTimestamp,\n        reactor_depth: usize,\n        instance_name: String,\n        function_started_sender: Option<oneshot::Sender<()>>,\n        subfunctions_in_same_isolate: bool,\n    ) -> anyhow::Result<(Transaction<RT>, FunctionOutcome)> {\n        let (tx, rx) = oneshot::channel();\n        let request = RequestType::Udf {\n            request: UdfRequest {\n                path_and_args,\n                udf_type,\n                transaction,\n                unix_timestamp,\n                journal,\n                context,\n                environment_data,\n                file_downloads: FileDownloads::default(),\n            },\n            response: tx,\n            queue_timer: queue_timer(),\n            rng_seed,\n            reactor_depth,\n            function_started_sender,\n            udf_callback: if subfunctions_in_same_isolate {\n                None\n            } else {\n                Some(self.clone())\n            },\n        };\n        self.send_request(Request::new(\n            instance_name,\n            request,\n            EncodedSpan::from_parent(),\n        ))?;\n        let (tx, outcome) = Self::receive_response(rx).await??;\n\n        Ok((tx, outcome))\n    }\n// …\npub struct SharedIsolateScheduler<RT: Runtime, W: IsolateWorker<RT>> {\n    rt: RT,\n    worker: W,\n    /// Vec of channels for sending work to individual workers.\n    worker_senders: Vec<\n        mpsc::Sender<(\n            Request<RT>,\n            ConcurrencyPermit,\n            oneshot::Sender<IdleWorkerInfo>,\n        )>,\n    >,\n    /// Map from client_id to stack of workers (implemented with a deque). The\n    /// most recently used worker for a given client is at the front of the\n    /// deque. These workers were previously used by this client, but may\n    /// safely be "stolen" for use by another client. A worker with a\n    /// `last_used_ts` older than `ISOLATE_IDLE_TIMEOUT` has already been\n    /// recreated and there will be no penalty for reassigning this worker to a\n    /// new client.\n    available_workers: HashMap<String, VecDeque<IdleWorkerState>>,\n    /// Set of futures awaiting a response from an active worker.\n    in_progress_workers:\n        FuturesUnordered<Join<oneshot::Receiver<IdleWorkerInfo>, Ready<ActiveWorkerState>>>,\n    /// Counts the number of active workers per client. Should only contain a\n    /// key if the value is greater than 0.\n    in_progress_count: HashMap<String, usize>,',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'isolate.determinism': {
    id: 'isolate.determinism',
    title: 'Seeded Math.random and frozen Date.now',
    repo: 'get-convex/convex-backend',
    path: 'crates/isolate/src/environment/udf/phase.rs',
    startLine: 449,
    endLine: 531,
    symbol: 'UdfPhase::begin_execution',
    lang: 'rust',
    summary:
      'At the start of execution the RNG is seeded with a supplied seed and the clock is fixed to one timestamp.',
    explain:
      'Math.random is backed by ChaCha12 seeded from rng_seed, and Date.now returns execution_unix_timestamp for the whole run. The phase also records whether the function observed randomness or time; the query cache uses observed time to expire results that depend on the clock.',
    notes: [
      {
        line: 467,
        text: 'Math.random is a seeded PRNG.'
      },
      {
        line: 468,
        text: 'Date.now() is frozen at this value.'
      },
      {
        line: 521,
        text: 'Remembered so cached results that read the clock can expire.'
      },
      {
        line: 526,
        text: 'Reading time at module import time is not allowed.'
      }
    ],
    code: '    pub fn begin_execution(\n        &mut self,\n        rng_seed: [u8; 32],\n        execution_unix_timestamp: UnixTimestamp,\n    ) -> anyhow::Result<()> {\n        if self.phase != Phase::Importing {\n            anyhow::bail!("Phase was already {:?}", self.phase)\n        }\n        let UdfPreloaded::Ready {\n            ref mut rng,\n            ref mut unix_timestamp,\n            ref mut performance_api,\n            ..\n        } = self.preloaded\n        else {\n            anyhow::bail!("Phase not initialized");\n        };\n        self.phase = Phase::Executing;\n        *rng = Some(ChaCha12Rng::from_seed(rng_seed));\n        *unix_timestamp = Some(execution_unix_timestamp);\n        if let Some(performance_api) = performance_api {\n            performance_api.begin_execution(&self.rt, execution_unix_timestamp)?;\n        }\n        Ok(())\n    }\n// …\n    pub fn unix_timestamp(&mut self) -> anyhow::Result<UnixTimestamp> {\n        let UdfPreloaded::Ready {\n            unix_timestamp,\n            ref mut observed_time_during_execution,\n            ..\n        } = self.preloaded\n        else {\n            anyhow::bail!("Phase not initialized");\n        };\n        if self.phase == Phase::Executing {\n            *observed_time_during_execution = true;\n        }\n        let Some(unix_timestamp) = unix_timestamp else {\n            // Fail for old modules without import time timestamp populated.\n            anyhow::bail!(ErrorMetadata::bad_request(\n                "NoDateDuringImport",\n                "Date unsupported at import time"\n            ));\n        };\n        Ok(unix_timestamp)\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'isolate.environment': {
    id: 'isolate.environment',
    title: 'No fetch or crypto randomness in queries and mutations',
    repo: 'get-convex/convex-backend',
    path: 'crates/isolate/src/environment/udf/mod.rs',
    startLine: 260,
    endLine: 373,
    symbol: 'DatabaseUdfSyscallProvider',
    lang: 'rust',
    summary:
      'The op provider for queries and mutations rejects async ops like fetch and timers and fixes performance.now for queries.',
    explain:
      'start_async_op is how fetch, setTimeout and similar are implemented in the runtime; for queries and mutations it always fails with "Please consider using an action". This is enforced in Rust, not by convention.',
    notes: [
      {
        line: 260,
        text: 'The error you see when calling fetch in a query.'
      },
      {
        line: 287,
        text: 'crypto.getRandomValues is not allowed.'
      },
      {
        line: 298,
        text: 'In queries performance.now() does not advance.'
      },
      {
        line: 365,
        text: 'Every async op (fetch, timers) is rejected.'
      }
    ],
    code: 'fn not_allowed_in_udf(name: &str, description: &str) -> ErrorMetadata {\n    ErrorMetadata::bad_request(\n        format!("No{name}InQueriesOrMutations"),\n        format!(\n            "Can\'t use {description} in queries and mutations. Please consider using an action. \\\n            See https://docs.convex.dev/functions/actions for more details.",\n        ),\n    )\n}\n// …\n    fn rng(&mut self) -> anyhow::Result<&mut ChaCha12Rng> {\n        self.phase.rng()\n    }\n\n    fn crypto_rng(&mut self) -> anyhow::Result<super::crypto_rng::CryptoRng> {\n        anyhow::bail!(not_allowed_in_udf("CryptoRng", "cryptographic randomness"))\n    }\n\n    fn unix_timestamp(&mut self) -> anyhow::Result<UnixTimestamp> {\n        self.phase.unix_timestamp()\n    }\n\n    fn performance_now(&mut self) -> anyhow::Result<Duration> {\n        match self.udf_type {\n            // Queries must be deterministic, so now() is fixed at its value at the\n            // start of execution and doesn\'t observe elapsed time.\n            UdfType::Query => self.phase.performance_now_fixed(),\n            UdfType::Mutation => self.phase.performance_now_incrementing(),\n            _ => anyhow::bail!("Expected a query or mutation"),\n        }\n    }\n// …\n        Ok(())\n    }\n\n    fn start_async_op(\n        &mut self,\n        request: AsyncOpRequest,\n        _resolver: Self::AsyncResolver,\n    ) -> anyhow::Result<()> {\n        anyhow::bail!(not_allowed_in_udf(\n            request.name_for_error(),\n            &request.description_for_error(),\n        ))',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'isolate.syscalls': {
    id: 'isolate.syscalls',
    title: 'Syscall dispatch: ctx.db calls into Rust',
    repo: 'get-convex/convex-backend',
    path: 'crates/isolate/src/environment/udf/async_syscall.rs',
    startLine: 255,
    endLine: 894,
    symbol: 'run_async_syscall_batch',
    lang: 'rust',
    summary:
      'Maps syscall names like 1.0/get, 1.0/insert and 1.0/queryStreamNext to Rust implementations operating on the transaction.',
    explain:
      'Your ctx.db.get, insert, patch and query iteration become JSON syscalls from the JS runtime into Rust. Reads are batched so many ctx.db.get calls in Promise.all become one batch. Scheduling (1.0/schedule) and storage are syscalls too, which is why they are transactional.',
    notes: [
      {
        line: 258,
        text: 'Reads are batched together.'
      },
      {
        line: 868,
        text: 'ctx.db.insert'
      },
      {
        line: 869,
        text: 'ctx.db.patch'
      },
      {
        line: 888,
        text: 'ctx.scheduler.runAfter writes into the same transaction.'
      }
    ],
    code: 'impl AsyncSyscallBatch {\n    pub fn new(name: String, args: JsonValue) -> Self {\n        match &*name {\n            "1.0/get" => Self::Reads(vec![AsyncRead::Get(args)]),\n            "1.0/queryStreamNext" => Self::Reads(vec![AsyncRead::QueryStreamNext(args)]),\n            "1.0/storageGetUrl" => Self::StorageGetUrls(vec![args]),\n            "1.0/storageGet" => Self::StorageGets(vec![args]),\n            _ => Self::Unbatched { name, args },\n// …\npub(super) async fn run_async_syscall_batch<RT: Runtime>(\n    provider: &mut DatabaseUdfSyscallProvider<RT>,\n    batch: AsyncSyscallBatch,\n    udf_callback: impl UdfCallback<RT>,\n) -> Vec<anyhow::Result<String>> {\n    let start = provider.phase.rt.monotonic_now();\n    let batch_name = batch.name().to_string();\n    let timer = async_syscall_timer(&batch_name);\n    // Outer error is a system error that encompases the whole batch, while\n    // inner errors are for individual batch items that may be system or developer\n    // errors.\n    let results = match batch {\n        AsyncSyscallBatch::Reads(batch_args) => query_batch(provider, batch_args).await,\n        AsyncSyscallBatch::StorageGetUrls(batch_args) => {\n            storage_get_url_batch(provider, batch_args).await\n        },\n        AsyncSyscallBatch::StorageGets(batch_args) => storage_get_batch(provider, batch_args).await,\n        AsyncSyscallBatch::Unbatched { name, args } => {\n            let result = match &name[..] {\n                // Database\n                "1.0/count" => Box::pin(count(provider, args)).await,\n                "1.0/insert" => Box::pin(insert(provider, args)).await,\n                "1.0/shallowMerge" => Box::pin(shallow_merge(provider, args)).await,\n                "1.0/replace" => Box::pin(replace(provider, args)).await,\n                "1.0/remove" => Box::pin(remove(provider, args)).await,\n                "1.0/queryPage" => Box::pin(query_page(provider, args)).await,\n                "1.0/getTransactionMetrics" => tx_metrics(provider),\n                "1.0/getFunctionMetadata" => function_metadata(provider),\n                "1.0/getDeploymentMetadata" => deployment_metadata(provider),\n                "1.0/getRequestMetadata" => request_metadata(provider),\n                // Auth\n                "1.0/getUserIdentity" => Box::pin(get_user_identity(provider, args)).await,\n                "1.0/signJwt" => Box::pin(sign_deployment_jwt(provider, args)).await,\n                // Storage\n                "1.0/storageDelete" => Box::pin(storage_delete(provider, args)).await,\n                "1.0/storageGetMetadata" => Box::pin(storage_get_metadata(provider, args)).await,\n                "1.0/storageGenerateUploadUrl" => {\n                    Box::pin(storage_generate_upload_url(provider, args)).await\n                },\n                "1.0/storageStore" => Box::pin(storage_store(provider, args)).await,\n                // Scheduling\n                "1.0/schedule" => Box::pin(schedule(provider, args)).await,\n                "1.0/cancel_job" => Box::pin(cancel_job(provider, args)).await,\n\n                // Audit logging\n                "1.0/auditLog" => Box::pin(audit_log(provider, args)).await,\n                // Audit logging (system UDFs only)\n                "1.0/writeDeploymentAuditLog" => {',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.transaction': {
    id: 'db.transaction',
    title: 'Transaction: read set + write set at a snapshot',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/transaction.rs',
    startLine: 174,
    endLine: 404,
    symbol: 'struct Transaction',
    lang: 'rust',
    summary: 'A transaction holds the read set, buffered writes and a snapshot index fixed at its begin timestamp.',
    explain:
      "Writes are buffered in the transaction and nothing is visible to others until commit. Reads go through the TransactionIndex, which overlays the transaction's own writes on the base snapshot, so you read your own writes inside a mutation. begin_timestamp is the snapshot timestamp every read sees.",
    notes: [
      {
        line: 191,
        text: 'Every index range read, used for OCC and subscriptions.'
      },
      {
        line: 192,
        text: 'Buffered writes, applied only on commit.'
      },
      {
        line: 403,
        text: 'All reads see the database as of this timestamp (MVCC).'
      }
    ],
    code: 'pub struct Transaction<RT: Runtime> {\n    pub(crate) identity: Identity,\n    pub(crate) id_generator: TransactionIdGenerator,\n\n    pub(crate) next_creation_time: CreationTime,\n\n    // Size of any functions scheduled from this transaction.\n    pub scheduled_size: ScheduledFunctionsSize,\n\n    // Size of the file storage accessed from this transaction.\n    pub file_storage_read_size: FileStorageReadSize,\n\n    pub(crate) file_uploads: NestedWrites<FileUploads>,\n\n    // Transaction limits (reads, writes, scheduled). Defaults to global limits.\n    pub(crate) limits: TransactionLimits,\n\n    pub(crate) reads: TransactionReadSet,\n    pub(crate) writes: NestedWrites<Writes>,\n// …\n    pub fn begin_timestamp(&self) -> RepeatableTimestamp {\n        self.index.base_snapshot().timestamp()\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.readSet': {
    id: 'db.readSet',
    title: 'ReadSet: index intervals',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/reads.rs',
    startLine: 68,
    endLine: 476,
    symbol: 'ReadSet / record_indexed_directly',
    lang: 'rust',
    summary: 'A read set is, per index, a set of key intervals the transaction read.',
    explain:
      'This is the read set from the diagrams. It does not record documents, it records key ranges on indexes, so it also covers documents that did not exist yet (phantoms). Each read adds an interval; the number of intervals is capped, which produces the "Too many reads" error.',
    notes: [
      {
        line: 71,
        text: 'The ranges of index keys read.'
      },
      {
        line: 98,
        text: 'Per-index intervals.'
      },
      {
        line: 99,
        text: 'Text search reads are tracked separately.'
      },
      {
        line: 466,
        text: 'Limit on the number of intervals in one function.'
      }
    ],
    code: '#[derive(Debug, Clone)]\npub struct IndexReads {\n    pub fields: IndexedFields,\n    pub intervals: IntervalSet,\n    pub stack_traces: Option<Vec<(Interval, StackTrace)>>,\n}\n// …\npub struct ReadSet {\n    indexed: WithHeapSize<BTreeMap<TabletIndexName, IndexReads>>,\n    search: WithHeapSize<BTreeMap<TabletIndexName, SearchQueryReads>>,\n}\n\n// …\n    pub fn record_indexed_directly(\n        &mut self,\n        index_name: TabletIndexName,\n        fields: IndexedFields,\n        interval: Interval,\n        limits: &TransactionLimits,\n    ) -> anyhow::Result<()> {\n        let _s = static_span!();\n\n        let (num_intervals_before, num_intervals_after) =\n            self._record_indexed(index_name, fields, [interval]);\n\n        self.num_intervals = self.num_intervals.saturating_sub(num_intervals_before);\n        self.num_intervals += num_intervals_after;\n        let max_intervals = limits.database_queries;\n        if self.num_intervals > max_intervals {\n            anyhow::bail!(\n                anyhow::anyhow!("top three: {}", self.top_three_intervals()).context(\n                    ErrorMetadata::pagination_limit(\n                        "TooManyReads",\n                        format!(\n                            "Too many reads in a single function execution (limit: {}). \\\n                             {OVER_LIMIT_HELP}",\n                            max_intervals,\n                        ),\n                    )\n                )\n            );\n        }\n        Ok(())',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.writes': {
    id: 'db.writes',
    title: 'Writes: the buffered write set',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/writes.rs',
    startLine: 199,
    endLine: 256,
    symbol: 'struct Writes',
    lang: 'rust',
    summary: 'The write set is an ordered set of document updates applied only at commit.',
    explain:
      'Every insert, patch, replace and delete becomes an Update in this set, with size limits checked as you go. Note that an insert registers the new id in the read set, so two transactions inserting the same id conflict.',
    notes: [
      {
        line: 203,
        text: 'Pending document changes, keyed by document id.'
      },
      {
        line: 253,
        text: 'Inserts also record a read, so concurrent inserts of one id conflict.'
      },
      {
        line: 255,
        text: 'Writes record reads on table metadata so concurrent schema changes conflict.'
      }
    ],
    code: 'pub struct Writes {\n    // N.B.: OrdMap/OrdSet are very sensitive to the size of keys and values (as\n    // a map stores a minimum of 64 key-value pairs, even if empty) and likes to\n    // clone them at will, so we store just a single Arc inside of it\n    updates: OrdSet<Update>,\n\n    // Fields below can be recomputed from `updates`.\n\n    // Size of writes to user tables\n    user_tx_size: TransactionWriteSize,\n    // Size of writes to system tables\n    system_tx_size: TransactionWriteSize,\n    // New `_index` documents, tracked so commit finalization can assign a\n    // persistence ID to database indexes that do not already have one.\n    new_index_document_ids: OrdSet<ResolvedDocumentId>,\n}\n// …\n    pub fn update(\n        &mut self,\n        bootstrap_tables: BootstrapTableIds,\n        is_system_document: bool,\n        reads: &mut TransactionReadSet,\n        document_id: ResolvedDocumentId,\n        old_document: Option<(ResolvedDocument, WriteTimestamp)>,\n        new_document: Option<PendingDocument>,\n        limits: &TransactionLimits,\n    ) -> anyhow::Result<()> {\n        if old_document.is_none() {\n            anyhow::ensure!(!self.updates.contains(&document_id), "Duplicate insert");\n            self.register_new_id(reads, document_id)?;\n        }\n        Self::record_reads_for_write(bootstrap_tables, reads, document_id.tablet_id)?;\n',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.committer': {
    id: 'db.committer',
    title: 'Committer: assign ts, check conflicts, persist',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/committer.rs',
    startLine: 269,
    endLine: 966,
    symbol: 'Committer::validate_commit',
    lang: 'rust',
    summary:
      'The single committer gives each commit a timestamp, rejects it if it conflicts, and queues its writes for persistence.',
    explain:
      "There is one committer per deployment, so commits are totally ordered. validate_commit assigns commit_ts, checks the transaction's read set against every write after its snapshot (validated_through) up to commit_ts, and if clean, appends its writes to pending_writes so later commits will conflict with it even before it reaches disk.",
    notes: [
      {
        line: 272,
        text: 'Commits with a timestamp that are not yet durable; still checked for conflicts.'
      },
      {
        line: 911,
        text: 'Commit timestamps are assigned here, strictly increasing.'
      },
      {
        line: 915,
        text: 'The OCC check.'
      },
      {
        line: 961,
        text: 'From now on this commit can cause conflicts for others.'
      }
    ],
    code: 'pub struct Committer<RT: Runtime> {\n    // Writes of commits that have a timestamp but have not finished writing to\n    // persistence, checked for conflicts alongside `log`.\n    pending_writes: PendingWrites,\n    // External log of writes for subscriptions.\n    log: LogWriter,\n\n    snapshot_manager: Writer<SnapshotManager>,\n    persistence: Arc<dyn Persistence>,\n    runtime: RT,\n    deployment_name: String,\n\n    last_assigned_ts: Timestamp,\n// …\n    fn validate_commit(\n        &mut self,\n        transaction: FinalTransaction,\n        write_source: WriteSource,\n        validated_through: Timestamp,\n    ) -> anyhow::Result<ValidatedCommit> {\n        let commit_ts = self.next_commit_ts()?;\n        metrics::log_commit_validation_window(commit_ts.secs_since_f64(validated_through));\n        let timer = metrics::commit_is_stale_timer();\n        if let Some(conflicting_read) =\n            self.commit_has_conflict(transaction.reads.read_set(), validated_through, commit_ts)?\n        {\n            anyhow::bail!(conflicting_read.into_error(\n                &transaction.table_mapping,\n                &transaction.component_registry,\n                &write_source\n            ));\n        }\n        timer.finish();\n\n        // The commit timestamp is now known: produce the final updates, with\n        // every unresolved commit timestamp in the write set replaced by it,\n        // so nothing unresolved reaches persistence or the durable indexes.\n        // Concrete documents move through without cloning.\n        let mut ordered_updates: Vec<DocumentUpdateWithPrevTs> = transaction\n            .writes\n            .into_coalesced_writes()\n            .map(|update| Arc::unwrap_or_clone(update).resolve(commit_ts))\n            .collect::<anyhow::Result<_>>()?;\n        // The updates are ordered using table_dependency_sort_key,\n        // which is the same order they should be applied to database metadata\n        // and index data structures\n        let bootstrap_tables = BootstrapTableIds::new(&transaction.table_mapping);\n        ordered_updates.sort_by_key(|update| {\n            table_dependency_sort_key(\n                bootstrap_tables,\n                InternalDocumentId::from(update.id),\n                update.new_document.as_ref(),\n            )\n        });\n\n        let (document_writes, index_writes, snapshot) =\n            self.compute_writes(commit_ts, &ordered_updates)?;\n\n        // Append the updates to pending_writes, so future conflicting commits\n        // will fail the `commit_has_conflict` check above, even before\n        // this transaction writes to persistence or is visible to reads. Note that\n        // this can cause theoretical false conflicts, where transaction has a conflict\n        // with another one, and the latter never ended up committing. This\n        // should be very rare, and false positives are acceptable by design.\n        let timer = metrics::pending_writes_append_timer();\n        let packed_updates: OrderedDocumentWrites = ordered_updates\n            .into_iter()\n            .map(|update| PackedDocumentUpdate::pack(&update))\n            .collect();\n        let index_registry = snapshot.index_registry.clone();\n        let pending_write = self.pending_writes.push_back(\n            commit_ts,\n            packed_updates.clone(),\n            write_source,\n            snapshot,\n        );',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.occ': {
    id: 'db.occ',
    title: 'The OCC check: do writes overlap my read set?',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/reads.rs',
    startLine: 167,
    endLine: 196,
    symbol: 'ReadSet::writes_overlap_by_index',
    lang: 'rust',
    summary:
      'For each index read, scans writes in (begin_ts, commit_ts] and checks whether any written index key falls in a read interval.',
    explain:
      'This function is OCC in Convex. It is also, nearly identically, how subscriptions are invalidated. A conflict means another commit wrote a key inside a range you read after your snapshot, so your result might have been different: the mutation is retried.',
    notes: [
      {
        line: 179,
        text: 'Only writes after the snapshot and up to the commit ts matter.'
      },
      {
        line: 182,
        text: 'Overlap test: written key inside a read interval.'
      },
      {
        line: 190,
        text: "The conflicting commit's timestamp, used to wait before retrying."
      }
    ],
    code: '    pub(crate) fn writes_overlap_by_index(\n        &self,\n        by_database_index: &OrdMap<TabletIndexName, OrdSet<ArcWriteInIndex<DatabaseIndexWrite>>>,\n        by_search_index: &OrdMap<TabletIndexName, OrdSet<ArcWriteInIndex<TextIndexWrite>>>,\n        from: Timestamp,\n        to: Timestamp,\n    ) -> Option<ConflictingReadWithWriteSource> {\n        // Check database index reads\n        for (index, index_reads) in self.indexed.iter() {\n            let Some(updates) = by_database_index.get(index) else {\n                continue;\n            };\n            for write in updates.range((Bound::Excluded(from), Bound::Included(to))) {\n                for update in &write.index_updates {\n                    for index_key in update.update.iter() {\n                        if index_reads.intervals.contains(index_key) {\n                            return Some(ConflictingReadWithWriteSource {\n                                read: ConflictingRead {\n                                    index: index.clone(),\n                                    id: update.document_id,\n                                    stack_traces: index_reads.stack_traces_covering(index_key),\n                                },\n                                write_source: write.write_source.clone(),\n                                write_ts: write.ts,\n                            });\n                        }\n                    }\n                }\n            }\n        }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.commitConflict': {
    id: 'db.commitConflict',
    title: 'commit_has_conflict: log + pending writes',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/committer.rs',
    startLine: 1025,
    endLine: 1038,
    symbol: 'Committer::commit_has_conflict',
    lang: 'rust',
    summary:
      'Checks the read set against the published write log and against writes that are committing but not yet durable.',
    explain:
      'Two sources are checked: the write log of recent durable commits, and pending_writes of commits that have a timestamp but are still being persisted. Both must be clean for the commit to proceed.',
    notes: [
      {
        line: 1031,
        text: 'Against recent durable commits.'
      },
      {
        line: 1034,
        text: 'Against in-flight commits.'
      }
    ],
    code: '    fn commit_has_conflict(\n        &self,\n        reads: &ReadSet,\n        validated_through: Timestamp,\n        commit_ts: Timestamp,\n    ) -> anyhow::Result<Option<ConflictingReadWithWriteSource>> {\n        if let Some(conflicting_read) = self.log.is_stale(reads, validated_through, commit_ts)? {\n            return Ok(Some(conflicting_read));\n        }\n        if let Some(conflicting_read) = self.pending_writes.is_stale(reads) {\n            return Ok(Some(conflicting_read));\n        }\n        Ok(None)\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.publish': {
    id: 'db.publish',
    title: 'publish_commit: make the commit visible',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/committer.rs',
    startLine: 1117,
    endLine: 1166,
    symbol: 'Committer::publish_commit',
    lang: 'rust',
    summary:
      'After the write is durable, appends it to the write log (which feeds subscriptions) and publishes a new snapshot.',
    explain:
      'This is the moment a commit becomes visible. log.append feeds the subscription manager; snapshot_manager.push makes the new state readable at commit_ts. Readers at older timestamps keep using older snapshots, which is MVCC.',
    notes: [
      {
        line: 1149,
        text: 'The write log the subscription manager tails.'
      },
      {
        line: 1161,
        text: 'New snapshot readable at commit_ts.'
      }
    ],
    code: "    fn publish_commit(\n        &mut self,\n        pending_write: PendingWriteHandle,\n        write_volume: WriteVolume,\n        writes: IndexKeyWrites,\n    ) {\n        let apply_timer = metrics::commit_apply_timer();\n        let commit_ts = pending_write.must_commit_ts();\n\n        let (ordered_updates, new_snapshot) = self.pending_writes.pop_first(pending_write);\n\n        // Write transaction state at the commit ts to the document store.\n        metrics::commit_rows(ordered_updates.len() as u64);\n        drop(ordered_updates);\n\n        metrics::write_log_commit_bytes(write_volume.bytes as usize);\n\n        let timer = metrics::write_log_append_timer();\n        let index_registry = &new_snapshot.index_registry;\n        let database_writes = writes.database.clone();\n        let apply_writes_callback = || {\n            self.index_cache_handle.apply_writes(\n                database_writes.iter().map(|(index_name, writes_in_index)| {\n                    (index_name, writes_in_index.index_updates.iter())\n                }),\n                &|index_name| {\n                    index_registry\n                        .get_enabled(index_name)\n                        .map(|index| index.id())\n                },\n            )\n        };\n        self.log.append(commit_ts, writes, apply_writes_callback);\n        drop(timer);\n\n        if let Some(table_counts) = new_snapshot.table_counts.as_ref() {\n            metrics::log_num_keys(table_counts.num_user_documents);\n            metrics::log_user_table_documents_size(table_counts.user_tables_size);\n            self.user_documents_size_gauge\n                .set(table_counts.user_docs_size as i64);\n        }\n\n        // Publish the new version of our database metadata and the index.\n        let mut snapshot_manager = self.snapshot_manager.write();\n        snapshot_manager.push(commit_ts, new_snapshot, write_volume);\n\n        apply_timer.finish();\n    }\n\n    /// Hand every commit request's read set to the blocking pool to be checked",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.timestamp': {
    id: 'db.timestamp',
    title: 'Timestamp: nanoseconds, unique per commit',
    repo: 'get-convex/convex-backend',
    path: 'crates/convex/sync_types/src/timestamp.rs',
    startLine: 17,
    endLine: 40,
    symbol: 'struct Timestamp',
    lang: 'rust',
    summary: 'A database timestamp is a u64 of nanoseconds since epoch, unique across transactions.',
    explain:
      'These are the ts values in Transition versions and MutationResponse. Because they are unique and ordered, "the state of the database at ts" is well defined.',
    notes: [
      {
        line: 19,
        text: 'Wall-clock based but strictly increasing.'
      },
      {
        line: 21,
        text: 'Plain integer, cheap to compare.'
      }
    ],
    code: "/// Database transaction timestamp.\n/// This is unique across all transactions.\n/// Units are nanoseconds since epoch.\n#[derive(Copy, Clone, Debug, PartialEq, PartialOrd, Ord, Eq, FromStr, Hash, Default)]\npub struct Timestamp(u64);\n\nimpl Timestamp {\n    // Some SQL and serialization don't support timestamps > i64::MAX,\n    // which is fine to use as an upper bound because real timestamps aren't that\n    // high.\n    pub const MAX: Self = Self(i64::MAX as u64);\n    pub const MIN: Self = Self(0);\n\n    #[inline]\n    pub fn succ_opt(&self) -> Option<Self> {\n        if *self >= Self::MAX {\n            None\n        } else {\n            Some(Self(self.0 + 1))\n        }\n    }\n\n    pub fn succ(&self) -> anyhow::Result<Self> {\n        self.succ_opt()",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.nextCommitTs': {
    id: 'db.nextCommitTs',
    title: 'next_commit_ts: strictly increasing timestamps',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/committer.rs',
    startLine: 1412,
    endLine: 1424,
    symbol: 'Committer::next_commit_ts',
    lang: 'rust',
    summary:
      'Picks the next commit timestamp as the max of the clock, the last assigned ts + 1, and the latest snapshot + 1.',
    explain:
      'Even if the wall clock goes backwards, commit timestamps keep increasing, so the transaction log stays totally ordered.',
    notes: [
      {
        line: 1418,
        text: 'Wall clock.'
      },
      {
        line: 1419,
        text: 'Never reuse or go back.'
      }
    ],
    code: '    fn next_commit_ts(&mut self) -> anyhow::Result<Timestamp> {\n        let _timer = next_commit_ts_seconds();\n        let latest_ts = self.snapshot_manager.read().latest_ts();\n        let max = cmp::max(\n            latest_ts.succ()?,\n            cmp::max(\n                self.runtime.generate_timestamp()?,\n                self.last_assigned_ts.succ()?,\n            ),\n        );\n        self.last_assigned_ts = max;\n        Ok(max)\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.writeLog': {
    id: 'db.writeLog',
    title: 'WriteLog: recent commits by index',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/write_log.rs',
    startLine: 557,
    endLine: 622,
    symbol: 'struct WriteLog',
    lang: 'rust',
    summary:
      'An in-memory log of recent commits organized by index, used for OCC checks and subscription invalidation.',
    explain:
      'Recent commits are kept in memory indexed by index name and timestamp. If a read set is older than purged_ts, the backend can no longer prove anything about it and returns an out-of-retention error; the caller then reruns from scratch.',
    notes: [
      {
        line: 558,
        text: 'One structure serves both OCC and subscriptions.'
      },
      {
        line: 565,
        text: 'Older history has been dropped from memory.'
      },
      {
        line: 612,
        text: 'Same overlap check as OCC.'
      }
    ],
    code: '/// WriteLog holds recent commits that have been written to persistence and\n/// snapshot manager. These commits may cause OCC aborts for new commits, and\n/// they may trigger subscriptions.\n#[derive(Clone)]\nstruct WriteLog {\n    by_database_index: WritesByIndex<DatabaseIndexWrite>,\n    by_text_index: WritesByIndex<TextIndexWrite>,\n    max_ts: Timestamp,\n    purged_ts: Timestamp,\n}\n// …\n    fn is_stale(\n        &self,\n        reads: &ReadSet,\n        reads_ts: Timestamp,\n        ts: Timestamp,\n    ) -> Result<Option<ConflictingReadWithWriteSource>, OutOfRetentionError> {\n        if reads_ts < self.purged_ts {\n            Err(OutOfRetentionError {\n                reads_ts,\n                purged_ts: self.purged_ts,\n            })\n        } else {\n            Ok(reads.writes_overlap_by_index(\n                &self.by_database_index.0,\n                &self.by_text_index.0,\n                reads_ts,\n                ts,\n            ))\n        }\n    }\n\n    /// Returns Err(write_ts) if the token could not be refreshed, where\n    /// write_ts is the timestamp of a conflicting write (if known)',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.subscriptions': {
    id: 'db.subscriptions',
    title: 'SubscriptionManager: tailing the write log',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/subscription.rs',
    startLine: 356,
    endLine: 530,
    symbol: 'SubscriptionManager::advance_log',
    lang: 'rust',
    summary: "Tracks every live query's read set and, for each new range of commits, finds which subscribers overlap.",
    explain:
      "This is the subscription manager from the diagram. Subscribers are indexed in an interval map per index. advance_log iterates new writes in the log from processed_ts to next_ts and, for each written key, queries the interval map for subscribers whose read ranges contain it. Those subscribers are notified, which completes the sync worker's invalidation future.",
    notes: [
      {
        line: 362,
        text: 'Every live subscription (one per query per client, deduplicated by cache).'
      },
      {
        line: 383,
        text: 'Each subscriber is just a read set plus a channel.'
      },
      {
        line: 500,
        text: 'Collected subscribers to invalidate for this batch of commits.'
      },
      {
        line: 517,
        text: 'Match written index keys against subscribed intervals.'
      }
    ],
    code: "/// Tracks all subscribers to queries and the read-set they're watching for\n/// updates on.\npub struct SubscriptionManager {\n    /// Unique identifier for this manager (used for retention coordination)\n    manager_id: usize,\n\n    subscribers: Slab<Subscriber>,\n    subscriptions: SubscriptionMap,\n    next_seq: Sequence,\n\n    closed_subscriptions: FuturesUnordered<BoxFuture<'static, SubscriptionKey>>,\n\n    log: LogReader,\n\n    retention_coordinator: RetentionCoordinator,\n\n    // The timestamp until which the worker has processed the log, which may be lagging behind\n    // `conflict_checker.max_ts()`.\n    //\n    // Invariant: All `ReadSet` in `subscribers` have a timestamp greater than or equal to\n    // `processed_ts`.\n    processed_ts: Arc<AtomicI64>,\n\n    invalidation_callback: InvalidationMetricCallback,\n}\n\nstruct Subscriber {\n    reads: Arc<ReadSet>,\n    sender: SubscriptionSender,\n// …\n    pub fn advance_log(&mut self, next_ts: Timestamp) -> anyhow::Result<()> {\n        let _timer = metrics::subscriptions_update_timer();\n        block_in_place(|| {\n            let processed_ts = self.processed_ts();\n            let from_ts = processed_ts.succ()?;\n\n            // Maps subscriber_id -> (earliest invalidating write_ts, write_source,\n            // tablet_id)\n            let mut to_notify: BTreeMap<SubscriberId, (Timestamp, Option<WriteSource>, TabletId)> =\n                BTreeMap::new();\n            {\n                let _timer = metrics::subscriptions_log_iterate_timer();\n                let mut num_index_updates = 0;\n                self.log.for_each_index(\n                    from_ts,\n                    next_ts,\n                    &mut to_notify,\n                    &mut num_index_updates,\n                    |index_name, updates, to_notify, num_index_updates| {\n                        if let Some(interval_map) = self.interval_map(index_name) {\n                            Self::process_log_entry(\n                                to_notify,\n                                num_index_updates,\n                                index_name,\n                                |notify, num_index_updates| {\n                                    Self::overlapping_database(\n                                        interval_map,\n                                        updates,\n                                        notify,\n                                        num_index_updates,\n                                    )\n                                },\n                            );\n                        }\n                    },\n                    |index_name, updates, to_notify, num_index_updates| {\n                        if let Some(text_subscription) =\n                            self.text_subscription_for_index(index_name)\n                        {",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.subscriptionMatch': {
    id: 'db.subscriptionMatch',
    title: 'overlapping_database: interval map lookup',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/subscription.rs',
    startLine: 662,
    endLine: 882,
    symbol: 'SubscriptionManager::overlapping_database',
    lang: 'rust',
    summary:
      'For each written index key, queries an interval map to find every subscription whose read range contains it.',
    explain:
      'Instead of checking every subscription against every write, subscriptions are stored in an interval map per index. Cost scales with the number of written keys, not the number of subscriptions.',
    notes: [
      {
        line: 680,
        text: 'Find all subscribed ranges containing this key.'
      },
      {
        line: 880,
        text: 'One interval map per index.'
      }
    ],
    code: "    pub fn overlapping_database<'a, I>(\n        interval_map: &IntervalMap,\n        ordered_index_updates: I,\n        notify: &mut (impl FnMut(SubscriberId, Timestamp, Option<WriteSource>) + ?Sized),\n        num_index_updates: &mut usize,\n    ) where\n        I: Iterator<Item = &'a WriteInIndex<DatabaseIndexWrite>>,\n    {\n        for update in ordered_index_updates {\n            let write_ts = update.ts;\n            let write_source = &update.write_source;\n            let mut notify_with_ts_and_write_source = |subscriber_id| {\n                let write_source_clone = write_source.is_udf().then(|| write_source.clone());\n                notify(subscriber_id, write_ts, write_source_clone)\n            };\n            for index_update in &update.index_updates {\n                *num_index_updates += 1;\n                for index_key in index_update.update.iter() {\n                    interval_map.query(&index_key.0, &mut notify_with_ts_and_write_source);\n                }\n            }\n        }\n    }\n// …\nstruct SubscriptionMap {\n    // TODO: remove nesting, merge all IntervalMaps into one big data structure\n    indexed: BTreeMap<TabletIndexName, (IndexedFields, IntervalMap)>,\n    search: TextSearchSubscriptions,\n}",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.snapshot': {
    id: 'db.snapshot',
    title: 'SnapshotManager: MVCC versions in memory',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/snapshot_manager.rs',
    startLine: 85,
    endLine: 687,
    symbol: 'SnapshotManager::snapshot',
    lang: 'rust',
    summary:
      'Keeps several versions of database metadata and in-memory indexes at recent timestamps so transactions can begin at any of them.',
    explain:
      'Snapshots use immutable copy-on-write data structures, so keeping many versions is cheap. snapshot(ts) finds the latest version at or before ts. Too old a ts returns out_of_retention.',
    notes: [
      {
        line: 94,
        text: 'Recent versions, ordered by timestamp.'
      },
      {
        line: 668,
        text: 'Beyond the window: the caller must retry at a newer ts.'
      },
      {
        line: 678,
        text: 'Find the version visible at ts.'
      }
    ],
    code: '/// The [SnapshotManager] maintains multiple versions of the [Snapshot]s at\n/// different timestamps. The snapshots internally use immutable data structures\n/// with copy-on-write semantics to provide memory-efficient multiversioning.\n///\n/// We maintain a bounded time range of versions,\n/// determined by `MAX_TRANSACTION_WINDOW`, allowing the `Database` layer to\n/// begin a transaction in any timestamp within that range.\npub struct SnapshotManager {\n    persisted_max_repeatable_ts: Timestamp,\n    versions: VecDeque<(Timestamp, Snapshot)>,\n    write_throughput_limiter: WriteThroughputLimiter,\n    waiters: Mutex<VecDeque<(Timestamp, oneshot::Sender<()>)>>,\n}\n// …\n    pub fn snapshot(&self, ts: Timestamp) -> anyhow::Result<Snapshot> {\n        if ts < self.earliest_ts() {\n            return Err(\n                anyhow::anyhow!(ErrorMetadata::out_of_retention()).context(format!(\n                    "Timestamp {ts} is too early, retry with a higher timestamp"\n                )),\n            );\n        }\n        anyhow::ensure!(\n            ts <= *self.latest_ts(),\n            "Timestamp {ts} is more recent than latest_ts {}",\n            self.latest_ts(),\n        );\n        let i = match self.versions.binary_search_by_key(&ts, |(ts, ..)| *ts) {\n            Ok(i) => i,\n            // This is the index where insertion would preserve sorted order. That is, it\'s the\n            // first index that has a timestamp greater than `ts`. So, we\'d like the immediately\n            // preceding element.\n            Err(i) => i.checked_sub(1).unwrap(),\n        };\n        let (_, snapshot) = &self.versions[i];\n        Ok(snapshot.clone())\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.indexRange': {
    id: 'db.indexRange',
    title: 'IndexRange: reading an index and recording the range',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/query/index_range.rs',
    startLine: 197,
    endLine: 228,
    symbol: 'IndexRange::start_next',
    lang: 'rust',
    summary:
      'Returns the next document from an index range and records the exact interval scanned so far in the read set.',
    explain:
      'Only the scanned prefix is recorded: used_interval is split at the cursor. A .take(10) on a big range records only the range up to the 10th key, so writes beyond it do not invalidate the query.',
    notes: [
      {
        line: 201,
        text: 'Counts toward read limits and bandwidth.'
      },
      {
        line: 220,
        text: 'Split the range at the cursor: only what was actually scanned.'
      },
      {
        line: 222,
        text: 'Add that interval to the read set.'
      }
    ],
    code: '        if let Some((index_position, v, timestamp)) = self.page.pop_front() {\n            // Charge for document read based on the size of the system table, rather than\n            // virtual table.\n            UserFacingModel::new(tx, self.namespace)\n                .record_read_document(&v, self.printable_index_name.table())?;\n\n            let v = if matches!(self.stable_index_name, StableIndexName::Virtual(_, _)) {\n                VirtualTable::new(tx)\n                    .system_to_virtual_doc(v.unpack(), self.version.clone())\n                    .await?\n            } else {\n                v.unpack().to_developer()\n            };\n\n            let index_bytes = index_position.len();\n            if let Some(intermediate_cursors) = &mut self.intermediate_cursors {\n                intermediate_cursors.push(CursorPosition::After(index_position.clone()));\n            }\n            let cursor_position = CursorPosition::After(index_position);\n            self.cursor_interval.curr_exclusive = Some(cursor_position.clone());\n            self.returned_results += 1;\n            let (used_interval, _) = self\n                .initial_unfetched_interval\n                .split(cursor_position, self.order);\n\n            tx.reads.record_indexed_directly(\n                tablet_index_name,\n                self.indexed_fields.clone(),\n                used_interval,\n                &tx.limits,\n            )?;\n',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'db.token': {
    id: 'db.token',
    title: 'Token: read set + timestamp',
    repo: 'get-convex/convex-backend',
    path: 'crates/database/src/token.rs',
    startLine: 13,
    endLine: 27,
    symbol: 'struct Token',
    lang: 'rust',
    summary: 'A Token packages a read set with the timestamp it was valid at.',
    explain:
      'Tokens are what subscriptions and the query cache hold. Refreshing a token to a newer ts means proving no write in between touched its read set.',
    notes: [
      {
        line: 18,
        text: 'What was read.'
      },
      {
        line: 19,
        text: 'When it was valid.'
      }
    ],
    code: '/// A token is a base64 serializable representation of the current read-state\n/// for a transaction. This can be externalized to a user and used to represent\n/// current transaction state.\n#[derive(Clone, Debug)]\npub struct Token {\n    read_set: Arc<ReadSet>,\n    ts: Timestamp,\n}\n\nimpl Token {\n    #[allow(unused)]\n    #[allow(unused)]\n    pub fn new(read_set: Arc<ReadSet>, ts: Timestamp) -> Self {\n        Self { read_set, ts }\n    }',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.trait': {
    id: 'persistence.trait',
    title: 'Persistence trait',
    repo: 'get-convex/convex-backend',
    path: 'crates/common/src/persistence/mod.rs',
    startLine: 329,
    endLine: 660,
    symbol: 'trait Persistence / PersistenceReader::index_scan',
    lang: 'rust',
    summary:
      'The storage interface: write document log entries plus index entries, and scan an index at a read timestamp.',
    explain:
      'Every backend (SQLite, Postgres, MySQL) implements the same two things: append documents and index entries, and scan an index range as of a timestamp. Everything else (transactions, OCC, subscriptions) lives above this layer in Rust.',
    notes: [
      {
        line: 338,
        text: 'Rows appended to the document log.'
      },
      {
        line: 339,
        text: 'Index entries written alongside.'
      },
      {
        line: 652,
        text: 'MVCC: scan as of this timestamp.'
      }
    ],
    code: "pub trait Persistence: Sync + Send + 'static {\n    /// Whether the persistence layer is freshely created or not.\n    fn is_fresh(&self) -> bool;\n\n    fn reader(&self) -> Arc<dyn PersistenceReader>;\n\n    /// Writes documents and the respective derived indexes.\n    async fn write<'a>(\n        &self,\n        documents: &'a [DocumentLogEntry],\n        indexes: &'a [PersistenceIndexEntry],\n        conflict_strategy: ConflictStrategy,\n    ) -> anyhow::Result<()>;\n\n// …\n    fn index_scan(\n        &self,\n        index: IndexRef,\n        tablet_id: TabletId,\n        read_timestamp: Timestamp,\n        range: &Interval,\n        order: Order,\n        size_hint: usize,\n        retention_validator: Arc<dyn RetentionValidator>,\n    ) -> IndexStream<'_>;\n\n    async fn get_persistence_global(\n        &self,",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.documentLog': {
    id: 'persistence.documentLog',
    title: 'DocumentLogEntry and PersistenceIndexEntry',
    repo: 'get-convex/convex-backend',
    path: 'crates/common/src/persistence/mod.rs',
    startLine: 60,
    endLine: 93,
    symbol: 'DocumentLogEntry',
    lang: 'rust',
    summary:
      'Each write is a new row (id, ts, value, prev_ts); deletes have value None. Index entries are (index, key, ts) → document id.',
    explain:
      'Nothing is updated in place. A patch appends a new version of the whole document at the new ts, and new index entries point at it. prev_ts links to the previous version.',
    notes: [
      {
        line: 64,
        text: 'None is a deletion (tombstone).'
      },
      {
        line: 65,
        text: 'Previous version of this document.'
      },
      {
        line: 88,
        text: 'Encoded index key, ordered bytes.'
      },
      {
        line: 89,
        text: 'Which document this index entry points to.'
      }
    ],
    code: "#[derive(Debug, Clone, PartialEq)]\npub struct DocumentLogEntry {\n    pub ts: Timestamp,\n    pub id: InternalDocumentId,\n    pub value: Option<ResolvedDocument>,\n    pub prev_ts: Option<Timestamp>,\n}\n// …\n#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]\npub struct PersistenceIndexEntry {\n    /// Whether index backfill may still be inserting entries for existing\n    /// documents.\n    pub mode: IndexWriteMode,\n    pub ts: Timestamp,\n    pub index: IndexRef,\n    pub key: IndexKeyBytes,\n    pub value: Option<InternalDocumentId>,\n    /// `Some` when the key had an entry before this one: always for a\n    /// tombstone, and for a live entry whose key the document's previous\n    /// revision also produced.\n    pub prev: Option<PrevIndexEntry>,",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.sqlite': {
    id: 'persistence.sqlite',
    title: 'SQLite schema: documents and indexes',
    repo: 'get-convex/convex-backend',
    path: 'crates/sqlite/src/lib.rs',
    startLine: 609,
    endLine: 638,
    symbol: 'documents / indexes tables',
    lang: 'rust',
    summary:
      'The whole database is two SQL tables: an append-only documents log and an indexes table keyed by (index_id, key, ts).',
    explain:
      'SQL here is a durable key-value log, not a relational model of your data. Your documents are JSON in json_value; your tables are just a table_id column. Every version of every document is a row keyed by ts.',
    notes: [
      {
        line: 615,
        text: 'Your document, serialized as JSON.'
      },
      {
        line: 620,
        text: 'Ordered by commit timestamp: a transaction log.'
      },
      {
        line: 637,
        text: 'Every version of every index key.'
      }
    ],
    code: 'CREATE TABLE IF NOT EXISTS documents (\n    id BLOB NOT NULL,\n    ts INTEGER NOT NULL,\n\n    table_id BLOB NOT NULL,\n\n    json_value TEXT NULL,\n    deleted INTEGER NOT NULL,\n\n    prev_ts INTEGER,\n\n    PRIMARY KEY (ts, table_id, id)\n);\nCREATE INDEX IF NOT EXISTS documents_by_table_and_id ON documents (table_id, id, ts);\n"#;\n\nconst INDEXES_INIT: &str = r#"\nCREATE TABLE IF NOT EXISTS indexes (\n    index_id BLOB NOT NULL,\n    ts INTEGER NOT NULL,\n\n    key BLOB NOT NULL,\n\n    deleted INTEGER NOT NULL,\n\n    table_id BLOB NULL,\n    document_id BLOB NULL,\n\n    PRIMARY KEY (index_id, key, ts)\n);',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.sqliteScan': {
    id: 'persistence.sqliteScan',
    title: 'MVCC index scan in SQL',
    repo: 'get-convex/convex-backend',
    path: 'crates/sqlite/src/lib.rs',
    startLine: 163,
    endLine: 186,
    symbol: 'SqlitePersistence::_index_scan_inner',
    lang: 'rust',
    summary:
      'For each key in range, picks the newest index entry with ts <= read_ts and joins the matching document version.',
    explain:
      'This query is MVCC in SQL: "latest version as of ts" per key. Deleted entries are filtered out. In practice most reads are served from in-memory caches above this layer.',
    notes: [
      {
        line: 168,
        text: 'Newest version of each key...'
      },
      {
        line: 170,
        text: '...as of the read timestamp.'
      },
      {
        line: 174,
        text: 'Skip keys whose latest version is a deletion.'
      }
    ],
    code: '        };\n        let query = format!(\n            r#"\nSELECT B.key, B.ts, B.document_id, C.table_id, C.json_value, C.prev_ts\nFROM (\n    SELECT index_id, key, MAX(ts) as max_ts\n    FROM indexes\n    WHERE index_id = $1 AND ts <= $2{lower}{upper}\n    GROUP BY index_id, key\n) A\nJOIN indexes B\nON B.deleted is FALSE\nAND A.index_id = B.index_id\nAND A.key = B.key\nAND A.max_ts = B.ts\nLEFT JOIN documents C\nON B.ts = C.ts\nAND B.table_id = c.table_id\nAND B.document_id = C.id\nORDER BY B.key {order}\n"#,\n        );\n\n        let connection = &self.inner.lock().connection;',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.sqliteWrite': {
    id: 'persistence.sqliteWrite',
    title: 'Writing documents and index entries',
    repo: 'get-convex/convex-backend',
    path: 'crates/sqlite/src/lib.rs',
    startLine: 291,
    endLine: 320,
    symbol: 'SqlitePersistence::write',
    lang: 'rust',
    summary: 'Inserts all document rows and index rows of a commit in one SQLite transaction.',
    explain:
      "A commit's document versions and index entries go in atomically. Deletes are written as rows with deleted = 1.",
    notes: [
      {
        line: 298,
        text: 'One SQL transaction per batch of commits.'
      },
      {
        line: 310,
        text: 'Deletion: no JSON, deleted flag set.'
      }
    ],
    code: "    async fn write<'a>(\n        &self,\n        documents: &'a [DocumentLogEntry],\n        indexes: &'a [PersistenceIndexEntry],\n        conflict_strategy: ConflictStrategy,\n    ) -> anyhow::Result<()> {\n        let mut inner = self.inner.lock();\n        let tx = inner.connection.transaction()?;\n        let mut insert_document_query = match conflict_strategy {\n            ConflictStrategy::Error => tx.prepare_cached(INSERT_DOCUMENT)?,\n            ConflictStrategy::Overwrite => tx.prepare_cached(INSERT_OVERWRITE_DOCUMENT)?,\n        };\n\n        for update in documents {\n            let (json_value, deleted) = if let Some(document) = &update.value {\n                assert_eq!(update.id, document.id_with_table_id());\n                let json_value = document.value().json_serialize()?;\n                (Some(json_value), 0)\n            } else {\n                (None, 1)\n            };\n            insert_document_query.execute(params![\n                &update.id.internal_id()[..],\n                &i64::from(update.ts),\n                &update.id.table().0[..],\n                &json_value,\n                &deleted,\n                &update.prev_ts.map(i64::from),\n            ])?;\n        }",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'persistence.postgres': {
    id: 'persistence.postgres',
    title: 'Postgres schema',
    repo: 'get-convex/convex-backend',
    path: 'crates/postgres/src/sql.rs',
    startLine: 55,
    endLine: 139,
    symbol: 'Postgres documents / indexes tables',
    lang: 'rust',
    summary:
      'The same two-table layout in Postgres, with the key split into prefix and suffix because of Postgres key length limits.',
    explain: 'Same design as SQLite: a document log and a multi-version index table. json_value is BYTEA here.',
    notes: [
      {
        line: 66,
        text: 'Document body.'
      },
      {
        line: 124,
        text: 'Index keys are split to fit Postgres primary key limits.'
      },
      {
        line: 129,
        text: 'Hash of the full key for uniqueness.'
      }
    ],
    code: "                    r#\"\nDO $$\nBEGIN\n    IF to_regclass('@db_name.documents') IS NULL THEN\n        CREATE TABLE IF NOT EXISTS @db_name.documents (\n            {instance_col}\n            id BYTEA NOT NULL,\n            ts BIGINT NOT NULL,\n\n            table_id BYTEA NOT NULL,\n\n            json_value BYTEA NOT NULL,\n            deleted BOOLEAN DEFAULT false,\n\n            prev_ts BIGINT\n        );\n// …\n                    r#\"\nDO $$\nBEGIN\n    IF to_regclass('@db_name.indexes') IS NULL THEN\n        CREATE TABLE IF NOT EXISTS @db_name.indexes (\n            {instance_col}\n            /* ids should be serialized as bytes but we keep it compatible with documents */\n            index_id BYTEA NOT NULL,\n            ts BIGINT NOT NULL,\n            /*\n            Postgres maximum primary key length is 2730 bytes, which\n            is why we split up the key. The first 2500 bytes are stored in key_prefix,\n            and the remaining ones are stored in key suffix if applicable.\n            NOTE: The key_prefix + key_suffix is store all values of IndexKey including\n            the id.\n            */\n            key_prefix BYTEA NOT NULL,\n            key_suffix BYTEA NULL,\n\n            /* key_sha256 of the full key, used in primary key to avoid duplicates in case\n            of key_prefix collision. */\n            key_sha256 BYTEA NOT NULL,\n\n            deleted BOOLEAN,\n\n            /* table_id should be populated iff deleted is false. */\n            table_id BYTEA NULL,\n            /* document_id should be populated iff deleted is false. */\n            document_id BYTEA NULL\n        );\n    END IF;\nEND $$;",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'value.id': {
    id: 'value.id',
    title: 'Document ID encoding',
    repo: 'get-convex/convex-backend',
    path: 'crates/value/src/id_v6.rs',
    startLine: 1,
    endLine: 93,
    symbol: 'DeveloperDocumentId::encode_into',
    lang: 'rust',
    summary: 'An ID is VInt(table number) + 16-byte internal id + 2-byte checksum footer, base32 encoded.',
    explain:
      'The table number inside the ID is why v.id("users") can reject an id from another table, and the checksum catches typos. IDs are not sequential, so they leak nothing about row counts.',
    notes: [
      {
        line: 3,
        text: 'Layout.'
      },
      {
        line: 76,
        text: 'Table number first.'
      },
      {
        line: 83,
        text: 'Checksum XOR version.'
      },
      {
        line: 87,
        text: 'Final string form.'
      }
    ],
    code: "//! We encode DocumentIds in two steps. First, we encode them into binary:\n//! ```text\n//! document_id = [ VInt(table_number) ] [ internal ID ] [ footer ]\n//! ```\n//! We use VInt encoding for the table number, which uses between one and five\n//! bytes. Then, we write the 16 bytes of the internal ID as is. Finally, the\n//! footer is a checksum of the ID so far XOR'd with the version number.\n//! ```text\n//! footer = fletcher16( [ VInt(table_number) ] [ internal ID ] ) ^ version\n//! ```\n// …\n    pub fn encoded_len(&self) -> usize {\n        let byte_length = vint_len(self.table().into()) + 16 + 2;\n        base32::encoded_len(byte_length)\n    }\n\n    pub fn encode_into<'a>(&self, out: &'a mut EncodedDocumentIdBuffer) -> &'a str {\n        let mut buf = [0; 28];\n\n        let mut pos = 0;\n\n        pos += vint_encode(self.table().into(), &mut buf[pos..]);\n        let f1 = fletcher16(&buf[..pos]);\n\n        buf[pos..(pos + 16)].copy_from_slice(&self.internal_id());\n        let f2 = fletcher16_simd(&self.internal_id().0);\n        pos += 16;\n\n        let footer = fletcher16_combine(f1, f2, 16) ^ VERSION;\n        buf[pos..(pos + 2)].copy_from_slice(&footer.to_le_bytes());\n        pos += 2;\n\n        base32::encode_into::<true>(&mut out.0, &buf, pos);\n\n        unsafe { std::str::from_utf8_unchecked(&out.0[..base32::encoded_len(pos)]) }\n    }\n\n    pub fn encode(&self) -> String {\n        self.encode_into(&mut Default::default()).to_owned()",
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'scheduler.mutation': {
    id: 'scheduler.mutation',
    title: 'Running a scheduled mutation exactly once',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/scheduled_jobs/mod.rs',
    startLine: 738,
    endLine: 806,
    symbol: 'ScheduledJobExecutor::handle_mutation',
    lang: 'rust',
    summary: 'Runs the scheduled mutation and marks the job Success in the same transaction, retrying on OCC.',
    explain:
      "Because the job's state change commits atomically with the mutation's writes, a scheduled mutation runs exactly once: either both commit or neither does and it retries.",
    notes: [
      {
        line: 745,
        text: 'Only proceed if the job is still pending.'
      },
      {
        line: 767,
        text: 'Visible only inside this transaction.'
      },
      {
        line: 796,
        text: "Marked done in the same transaction as the mutation's writes."
      },
      {
        line: 805,
        text: 'One atomic commit.'
      }
    ],
    code: '        let mut backoff = Backoff::new(*SCHEDULER_OCC_INITIAL_BACKOFF, *SCHEDULER_OCC_MAX_BACKOFF);\n        let udf_args = job.udf_args()?;\n        let request_id = RequestId::new();\n        loop {\n            let mutation_retry_count = backoff.failures() as usize;\n            let usage_tracker = FunctionUsageTracker::new();\n            let Some((mut tx, job)) = self\n                .new_transaction_for_job_state(job_id, &job, usage_tracker.clone())\n                .await?\n            else {\n                // Continue without running function since the job state has changed\n                return Ok(());\n// …\n            // Stage a write so that the mutation can observe its own\n            // `_scheduled_functions` record as `inProgress`. This is invisible to\n            // other transactions, for whom the job stays `pending` until it\n            // reaches a completion state.\n            let mut in_progress_job = job.clone();\n            in_progress_job.state = ScheduledJobState::InProgress {\n                request_id: context.request_id.clone(),\n                execution_id: context.execution_id,\n            };\n            SchedulerModel::new(&mut tx, namespace)\n                .replace(job_id, in_progress_job)\n                .await?;\n\n            let result = if let Fault::Error(e) = pause_client.wait(SCHEDULED_JOB_EXECUTING).await {\n                tracing::info!("Injected error before running mutation");\n                Err(e)\n            } else {\n                self.runner\n                    .run_mutation_no_udf_log(\n                        tx,\n                        PublicFunctionPath::Component(path.clone()),\n                        udf_args.clone(),\n                        caller.allowed_visibility(),\n                        context.clone(),\n                        None,\n                    )\n                    .await\n            };\n            let (stats, execution_time, outcome) = match result {\n                Ok((mut tx, mut outcome)) => {\n                    let stats = tx.take_stats();\n                    let execution_time = start.elapsed();\n                    if outcome.result.is_ok() {\n                        SchedulerModel::new(&mut tx, namespace)\n                            .complete(job_id, ScheduledJobState::Success)\n                            .await?;\n                        let commit_result = if let Fault::Error(e) =\n                            pause_client.wait(SCHEDULED_JOB_COMMITTING).await\n                        {\n                            tracing::info!("Injected error before committing mutation");\n                            Err(e)\n                        } else {\n                            self.database\n                                .commit_with_write_source(tx, WriteSource::mutation(path.clone()))\n                                .await',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'scheduler.action': {
    id: 'scheduler.action',
    title: 'Scheduled actions are at most once',
    repo: 'get-convex/convex-backend',
    path: 'crates/application/src/scheduled_jobs/mod.rs',
    startLine: 1016,
    endLine: 1030,
    symbol: 'ScheduledJobExecutor::handle_action',
    lang: 'rust',
    summary:
      'If an action job is found already InProgress (the backend crashed mid-run), it is marked Failed rather than rerun.',
    explain:
      'Actions have side effects outside the database, so Convex will not run them twice. A crash mid-action results in a failed job, which is why critical action work should be retried explicitly (for example with the action-retrier component).',
    notes: [
      {
        line: 1022,
        text: 'The guarantee, stated in code.'
      },
      {
        line: 1026,
        text: 'Mark failed instead of rerunning.'
      }
    ],
    code: '            ScheduledJobState::InProgress {\n                ref request_id,\n                ref execution_id,\n            } => {\n                // This case can happen if there is a system error while executing\n                // the action or if backend exits after executing the action but\n                // before updating the state. Since we execute actions at most once,\n                // complete this job and log the error.\n                let message = "Transient error while executing action".to_string();\n                SchedulerModel::new(&mut tx, namespace)\n                    .complete(job_id, ScheduledJobState::Failed(message.clone()))\n                    .await?;\n                self.database\n                    .commit_with_write_source(tx, "scheduled_job_action_error")\n                    .await?;',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'search.text': {
    id: 'search.text',
    title: 'Text search on Tantivy',
    repo: 'get-convex/convex-backend',
    path: 'crates/search/src/text_index_manager.rs',
    startLine: 164,
    endLine: 197,
    symbol: 'TextIndexManager::search',
    lang: 'rust',
    summary:
      'Compiles a search query against a Tantivy schema, runs it, and returns results plus search reads for the read set.',
    explain:
      'Full-text search is built on Tantivy. compile returns reads alongside the query, so search queries also have read sets and are reactive.',
    notes: [
      {
        line: 174,
        text: 'Tantivy index schema derived from your searchIndex.'
      },
      {
        line: 175,
        text: 'Search reads go into the read set, which makes search reactive.'
      }
    ],
    code: '    pub async fn search(\n        &self,\n        index: &Index,\n        search: &InternalSearch,\n        searcher: Arc<dyn Searcher>,\n        search_storage: Arc<dyn Storage>,\n        version: SearchVersion,\n    ) -> anyhow::Result<QueryResults> {\n        let timer = metrics::search_timer(&SEARCHLIGHT_CLUSTER_NAME);\n        let tantivy_schema =\n            TantivySearchIndexSchema::new_for_index(index, &search.printable_index_name()?)?;\n        let (compiled_query, reads) = tantivy_schema.compile(search, version)?;\n\n        let TextSearchResults {\n            revisions_with_keys,\n            filtered_bytes_searched,\n        } = self\n            .run_compiled_query(\n                index,\n                &search.printable_index_name()?,\n                tantivy_schema,\n                compiled_query,\n                searcher,\n                search_storage,\n            )\n            .await?;\n\n        let results = QueryResults {\n            revisions_with_keys,\n            reads,\n            filtered_bytes_searched,\n        };\n        metrics::finish_search(timer, &results.revisions_with_keys);\n        Ok(results)',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'search.vector': {
    id: 'search.vector',
    title: 'Vector search on Qdrant segments',
    repo: 'get-convex/convex-backend',
    path: 'crates/vector/src/vector_index_manager.rs',
    startLine: 450,
    endLine: 496,
    symbol: 'VectorIndexManager::vector_search',
    lang: 'rust',
    summary: 'Runs a vector search over on-disk Qdrant segments plus an in-memory index of recent writes.',
    explain:
      "Vector indexes use Qdrant's segment format. Recent writes not yet in a disk segment are searched from memory_index, so results include fresh data.",
    notes: [
      {
        line: 471,
        text: 'Built on Qdrant segments.'
      },
      {
        line: 488,
        text: 'Recent writes not yet flushed to disk.'
      }
    ],
    code: '    pub async fn vector_search(\n        &self,\n        index: &Index,\n        query: InternalVectorSearch,\n        searcher: Arc<dyn VectorSearcher>,\n        search_storage: Arc<dyn Storage>,\n    ) -> anyhow::Result<Vec<VectorSearchQueryResult>> {\n        let timer = metrics::search_timer(&SEARCHLIGHT_CLUSTER_NAME);\n        let result: anyhow::Result<_> = try_anyhow!({\n            let IndexConfig::Vector { ref spec, .. } = index.metadata.config else {\n                anyhow::bail!(ErrorMetadata::bad_request(\n                    "IndexNotAVectorIndexError",\n                    format!(\n                        "Index {} is not a vector index",\n                        query.printable_index_name()?\n                    )\n                ));\n            };\n            let Some((vector_index, memory_index)) = self.require_ready_index(&index.id())? else {\n                anyhow::bail!("Vector index {:?} not available", index.id());\n            };\n            let qdrant_schema = QdrantSchema::new(spec);\n            let VectorIndexState::SnapshottedAt(snapshot) = vector_index else {\n                anyhow::bail!(index_backfilling_error(&query.printable_index_name()?));\n            };\n            let metric_labels =\n                SearchIndexMetricLabels::new(Some(index.id()), None::<&str>).to_owned();\n            let (disk_revisions, vector_index_type) = match snapshot.data {\n                VectorIndexSnapshotData::Unknown(_) => {\n                    anyhow::bail!(index_backfilling_error(&query.printable_index_name()?))\n                },\n                VectorIndexSnapshotData::MultiSegment(ref segments) => (\n                    self.multi_segment_search(\n                        query,\n                        searcher,\n                        segments,\n                        search_storage,\n                        qdrant_schema,\n                        memory_index,\n                        snapshot.ts,\n                        metric_labels,\n                    )\n                    .await?,\n                    VectorIndexType::MultiSegment,\n                ),\n            };\n            (disk_revisions, vector_index_type)',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'storage.files': {
    id: 'storage.files',
    title: 'File storage: upload, then a short transaction',
    repo: 'get-convex/convex-backend',
    path: 'crates/file_storage/src/core.rs',
    startLine: 395,
    endLine: 632,
    symbol: 'TransactionalFileStorage::upload_file / store_entry',
    lang: 'rust',
    summary:
      'Streams the file to object storage first, then commits a small _storage document in a separate quick transaction.',
    explain:
      'The slow upload happens outside any transaction; only the metadata row is committed, to keep OCC windows short. The storageId you get is different from the object storage key.',
    notes: [
      {
        line: 407,
        text: 'Stream to object storage (S3 in the cloud, local disk self-hosted).'
      },
      {
        line: 422,
        text: 'storageId is not the storage key.'
      },
      {
        line: 625,
        text: 'Transaction only after the upload.'
      }
    ],
    code: '    pub async fn upload_file(\n        &self,\n        content_length: Option<ContentLength>,\n        content_type: Option<ContentType>,\n        file: impl Stream<Item = anyhow::Result<impl Into<Bytes>>> + Send,\n        expected_sha256: Option<Sha256Digest>,\n    ) -> anyhow::Result<FileStorageEntry> {\n        let storage_id = StorageUuid::from(self.rt.new_uuid_v4());\n\n        tracing::info!("Uploading with content length {content_length:?}");\n        let timer = metrics::store_file_timer();\n\n        let mut upload = self.storage.start_upload().await?;\n        let file = file.map(|chunk| chunk.map(|chunk| chunk.into()));\n        let (size, actual_sha256) = upload.try_write_parallel_and_hash(file).await?;\n        if let Some(expected_sha256) = expected_sha256\n            && expected_sha256 != actual_sha256\n        {\n            let msg = format!(\n                "Sha256 mismatch. Expected: {} Actual: {}",\n                expected_sha256.as_base64(),\n                actual_sha256.as_base64()\n            );\n\n            anyhow::bail!(ErrorMetadata::bad_request("Sha256Mismatch", msg));\n        }\n\n        // Key in underlying storage is a different UUID from the one we hand out.\n        let storage_key = upload.complete().await?;\n\n        let elapsed = timer.finish();\n        tracing::info!(\n            "Wrote file {size} to {storage_key:?}. Total:{elapsed:?} ContentType:{content_type:?}",\n        );\n\n        let entry = FileStorageEntry {\n            storage_id,\n            storage_key,\n            sha256: actual_sha256,\n            size: size.try_into()?,\n            content_type: content_type.map(|ct| ct.to_string()),\n        };\n\n// …\n    pub async fn store_entry(\n        &self,\n        namespace: TableNamespace,\n        entry: FileStorageEntry,\n        usage_tracker: &dyn StorageUsageTracker,\n    ) -> anyhow::Result<DeveloperDocumentId> {\n        let size = entry.size;\n        let content_type = entry\n            .content_type\n            .as_ref()\n            .map(|ct| ct.parse())\n            .transpose()?;\n\n        // Start/Complete transaction after the slow upload process\n        // to avoid OCC risk.\n        let mut tx = self.database.begin(Identity::system()).await?;\n        let (_, virtual_id) = self\n            .transactional_file_storage\n            .store_file_entry(&mut tx, namespace, entry)\n            .await?;\n        let component_path = tx.must_component_path(ComponentId::from(namespace))?;\n        self.database',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'node.executor': {
    id: 'node.executor',
    title: 'NodeExecutor: "use node" actions',
    repo: 'get-convex/convex-backend',
    path: 'crates/node_executor/src/executor.rs',
    startLine: 148,
    endLine: 266,
    symbol: 'NodeActions::execute',
    lang: 'rust',
    summary:
      'Node actions are sent to a separate executor (AWS Lambda in the cloud, a local Node process self-hosted) and called back over HTTP.',
    explain:
      'This is the other runtime. It is not a V8 isolate in the backend; it is a request to an external Node environment, which calls back to the backend (backend_address) for ctx.runQuery and ctx.runMutation.',
    notes: [
      {
        line: 150,
        text: 'Implemented by Lambda (cloud) or a local Node process.'
      },
      {
        line: 160,
        text: 'Lambda request id in the cloud.'
      },
      {
        line: 253,
        text: 'Node calls back into the backend for runQuery and runMutation.'
      }
    ],
    code: 'pub trait NodeExecutor: Sync + Send {\n    fn enable(&self) -> anyhow::Result<()>;\n    async fn invoke(\n        &self,\n        request: ExecutorRequest,\n        log_line_sender: mpsc::UnboundedSender<LogLine>,\n    ) -> anyhow::Result<InvokeResponse>;\n    fn shutdown(&self);\n}\n\npub struct InvokeResponse {\n    pub response: JsonValue,\n    pub aws_request_id: Option<String>,\n}\n// …\n    pub async fn execute(\n        &self,\n        request: ExecuteRequest,\n        log_line_sender: mpsc::UnboundedSender<LogLine>,\n        source_maps_callback: impl Future<Output = anyhow::Result<\n            BTreeMap<CanonicalizedModulePath, SourceMap>>>\n            + Send,\n    ) -> anyhow::Result<NodeActionOutcome> {\n        let path = request.path_and_args.path().clone();\n        let timer = node_executor("execute");\n        let request = ExecutorRequest::Execute {\n            request,\n            backend_address: self.convex_origin.clone(),\n            // Use the user facing timeout here, which should be less than the\n            // total Node timeout. This allows us to preempt early and give\n            // better error message and logs in the common case.\n            timeout: self.user_timeout,\n            deployment: self.deployment.clone(),\n        };\n        let InvokeResponse {\n            response,\n            aws_request_id,\n        } = self.executor.invoke(request, log_line_sender).await?;\n        let execute_result = ExecuteResponse::try_from(response.clone()).with_context(|| {\n            format!("Failed to deserialize execute (aws_request_id: {aws_request_id:?}) Response: {response}")\n        })?;',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'http.actions': {
    id: 'http.actions',
    title: 'HTTP actions: /http/* routes',
    repo: 'get-convex/convex-backend',
    path: 'crates/local_backend/src/http_actions.rs',
    startLine: 157,
    endLine: 180,
    symbol: 'http_any_method',
    lang: 'rust',
    summary: 'Any request under /http/ is turned into an HTTP action invocation and its response is streamed back.',
    explain:
      'Auth is optional here: a Convex auth token in Authorization is used if present, otherwise the request runs with an unknown identity and your code checks auth itself.',
    notes: [
      {
        line: 159,
        text: 'Convex auth if the header has a valid token.'
      },
      {
        line: 169,
        text: 'Otherwise no identity; your code decides.'
      },
      {
        line: 171,
        text: 'The response is streamed.'
      }
    ],
    code: 'pub async fn http_any_method(\n    State(st): State<RouterState>,\n    TryExtractIdentity(identity_result): TryExtractIdentity,\n    ExtractRequestId(request_id): ExtractRequestId,\n    ExtractRequestMetadata(request_metadata): ExtractRequestMetadata,\n    ExtractResolvedHostname(host): ExtractResolvedHostname,\n    ExtractHttpRequestMetadata(http_request_metadata): ExtractHttpRequestMetadata,\n) -> Result<impl IntoResponse, HttpResponseError> {\n    // The `Authorization` header for the request may contain a token corresponding\n    // to Convex auth, or it could be something separate managed by the developer.\n    // Try to extract the identity based on the Convex auth, but allow the request\n    // to go through if the header does not seem to specify Convex auth.\n    let identity = identity_result.unwrap_or_else(|e| Identity::Unknown(e.downcast().ok()));\n\n    let mut http_response_stream = stream_http_response(\n        host,\n        RequestContext::new(request_id, request_metadata),\n        http_request_metadata,\n        identity,\n        st.api.clone(),\n    );\n    let head = http_response_stream.try_next().await?;\n    let Some(HttpActionResponsePart::Head(response_head)) = head else {\n        return Err(anyhow::anyhow!("Did not receive HTTP response head first").into());',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  },
  'local_backend.router': {
    id: 'local_backend.router',
    title: 'Backend HTTP router',
    repo: 'get-convex/convex-backend',
    path: 'crates/local_backend/src/router.rs',
    startLine: 398,
    endLine: 421,
    symbol: 'router',
    lang: 'rust',
    summary: 'Mounts /api/sync (WebSocket), /api/storage and /http/ routes on the self-hosted backend.',
    explain: 'One Rust process serves the sync WebSocket, the HTTP API, storage and your HTTP actions.',
    notes: [
      {
        line: 402,
        text: 'The WebSocket endpoint the client connects to.'
      },
      {
        line: 410,
        text: 'File upload and download.'
      },
      {
        line: 417,
        text: 'Your http.ts routes.'
      }
    ],
    code: '\n    let migrated_api_routes = Router::new()\n        .merge(browser_routes)\n        .merge(public_routes)\n        .route("/sync", get(sync))\n        .route(\n            "/public_openapi.json",\n            axum::routing::get({\n                let spec = public_openapi_spec.clone();\n                move || async move { spec }\n            }),\n        )\n        .nest("/storage", storage_api_routes());\n    let migrated = Router::new()\n        .nest("/api", migrated_api_routes)\n        .layer(cors())\n        // Order matters. Layers only apply to routes above them.\n        // Notably, any layers added here won\'t apply to common routes\n        // added inside `serve_http`\n        .nest("/http/", http_action_routes())\n        .with_state(RouterState {\n            api: Arc::new(st.application.clone()),\n            runtime: st.application.runtime(),\n            subscription_reconnect_rate_limiter: None,',
    sha: '95d8719cb6931cd2322453bb900dfcd5a732fe81'
  }
};

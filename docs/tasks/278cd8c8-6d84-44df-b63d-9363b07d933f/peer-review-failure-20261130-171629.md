<!-- KAINBAIN AUTO-GENERATED REPORT -->
# Stage Report: Peer review

**Task:** Pr view is just showing as blank for all MRs ![image.png](assets/image.png) Should allow me to review the code changes made and provide feedback but it seems either agents are never making code changes which I doubt but cant rule out.  THis is likely some sort of problem with the git diff logic. Maybe possibly caused by having a different pipeline destinations?
**Stage Type:** `agent`
**Model:** `utility`
**Duration:** 31.557s
**Status:** FAILED

### Summary of Changes
Transient infrastructure error (attempt 1/5, budget 5 from global config, next delay 1225ms, signal unknown): [Harness Run Error] model `muse-ember-1.0` does not exist or you lack access [request_id=589eb912-be4b-48da-8ba6-071a70c59877] — retrying same stage

### Execution Output
```
[Harness Run Error] model `muse-ember-1.0` does not exist or you lack access [request_id=589eb912-be4b-48da-8ba6-071a70c59877]
```

### Modified Files
- (No files modified / inspection only)

### Verification Status
- Stage execution failed with error: [Harness Run Error] model `muse-ember-1.0` does not exist or you lack access [request_id=589eb912-be4b-48da-8ba6-071a70c59877]
- Triggered fallback routing.
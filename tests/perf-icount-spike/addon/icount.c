// Spike: N-API addon that reads user-space CPU instructions retired, in-process, so a Jest run can use it as its clock.
//   macOS: thread_selfcounts() (calling thread, read from the PMU on each call) and proc_pid_rusage() (whole process).
//   Linux: perf_event_open() on the calling thread, user space only.
// Exports: threadInstructions(), threadCycles(), processInstructions(), processCycles(), backend().
// Every function returns a double (exact up to 2^53, ~100 days of instructions at 1 GHz).
#if defined(__linux__)
#define _GNU_SOURCE
#endif
#include <node_api.h>
#include <stdint.h>
#include <string.h>

#if defined(__APPLE__)
#include <libproc.h>
#include <sys/resource.h>
#include <unistd.h>

// Private but exported by libsystem_kernel; no root needed. Type 1 fills {instructions, cycles} for the calling thread.
extern int thread_selfcounts(int type, void *buf, size_t nbytes);
#define THSC_CPI 1

static int readThread(uint64_t *instructions, uint64_t *cycles) {
    uint64_t counts[2] = {0, 0};
    if (thread_selfcounts(THSC_CPI, counts, sizeof(counts)) != 0) {
        return -1;
    }
    *instructions = counts[0];
    *cycles = counts[1];
    return 0;
}

static int readProcess(uint64_t *instructions, uint64_t *cycles) {
    struct rusage_info_v4 info;
    if (proc_pid_rusage(getpid(), RUSAGE_INFO_V4, (rusage_info_t *)&info) != 0) {
        return -1;
    }
    *instructions = info.ri_instructions;
    *cycles = info.ri_cycles;
    return 0;
}

static const char *BACKEND = "darwin:thread_selfcounts+proc_pid_rusage";

#elif defined(__linux__)
#include <linux/perf_event.h>
#include <sys/ioctl.h>
#include <sys/syscall.h>
#include <unistd.h>

// One counter group per thread (instructions leader + cycles). Opened lazily on first read from that thread.
static __thread int threadInstrFd = -1;
static __thread int threadCycleFd = -1;
static int processInstrFd = -1;
static int processCycleFd = -1;

static int openCounter(uint64_t config, pid_t pid, int groupFd, int inherit) {
    struct perf_event_attr attr;
    memset(&attr, 0, sizeof(attr));
    attr.type = PERF_TYPE_HARDWARE;
    attr.size = sizeof(attr);
    attr.config = config;
    attr.exclude_kernel = 1;
    attr.exclude_hv = 1;
    attr.exclude_idle = 1;
    attr.inherit = inherit;
    return (int)syscall(SYS_perf_event_open, &attr, pid, -1, groupFd, 0);
}

static int readFd(int fd, uint64_t *value) {
    return read(fd, value, sizeof(*value)) == (ssize_t)sizeof(*value) ? 0 : -1;
}

static int readThread(uint64_t *instructions, uint64_t *cycles) {
    if (threadInstrFd < 0) {
        // pid 0 + cpu -1: this thread only, on any CPU. Counts from now on, so callers take differences.
        threadInstrFd = openCounter(PERF_COUNT_HW_INSTRUCTIONS, 0, -1, 0);
        if (threadInstrFd < 0) {
            return -1;
        }
        threadCycleFd = openCounter(PERF_COUNT_HW_CPU_CYCLES, 0, threadInstrFd, 0);
    }
    *cycles = 0;
    if (readFd(threadInstrFd, instructions) != 0) {
        return -1;
    }
    if (threadCycleFd >= 0) {
        readFd(threadCycleFd, cycles);
    }
    return 0;
}

// perf_event_open cannot count threads that already exist, so "process" = this thread plus threads it starts later.
static int readProcess(uint64_t *instructions, uint64_t *cycles) {
    if (processInstrFd < 0) {
        processInstrFd = openCounter(PERF_COUNT_HW_INSTRUCTIONS, 0, -1, 1);
        if (processInstrFd < 0) {
            return -1;
        }
        processCycleFd = openCounter(PERF_COUNT_HW_CPU_CYCLES, 0, -1, 1);
    }
    *cycles = 0;
    if (readFd(processInstrFd, instructions) != 0) {
        return -1;
    }
    if (processCycleFd >= 0) {
        readFd(processCycleFd, cycles);
    }
    return 0;
}

static const char *BACKEND = "linux:perf_event_open";

#else
// Windows has no user-mode instruction counter API; QueryThreadCycleTime() gives cycles only. Not implemented.
static int readThread(uint64_t *instructions, uint64_t *cycles) {
    (void)instructions;
    (void)cycles;
    return -1;
}
static int readProcess(uint64_t *instructions, uint64_t *cycles) {
    (void)instructions;
    (void)cycles;
    return -1;
}
static const char *BACKEND = "unsupported";
#endif

typedef int (*Reader)(uint64_t *instructions, uint64_t *cycles);

static napi_value returnCount(napi_env env, Reader reader, int wantCycles) {
    uint64_t instructions = 0;
    uint64_t cycles = 0;
    napi_value result;
    if (reader(&instructions, &cycles) != 0) {
        napi_throw_error(env, NULL, "icount: hardware counter unavailable");
        return NULL;
    }
    napi_create_double(env, (double)(wantCycles ? cycles : instructions), &result);
    return result;
}

static napi_value ThreadInstructions(napi_env env, napi_callback_info info) {
    (void)info;
    return returnCount(env, readThread, 0);
}
static napi_value ThreadCycles(napi_env env, napi_callback_info info) {
    (void)info;
    return returnCount(env, readThread, 1);
}
static napi_value ProcessInstructions(napi_env env, napi_callback_info info) {
    (void)info;
    return returnCount(env, readProcess, 0);
}
static napi_value ProcessCycles(napi_env env, napi_callback_info info) {
    (void)info;
    return returnCount(env, readProcess, 1);
}
static napi_value Backend(napi_env env, napi_callback_info info) {
    (void)info;
    napi_value result;
    napi_create_string_utf8(env, BACKEND, NAPI_AUTO_LENGTH, &result);
    return result;
}

static napi_value Init(napi_env env, napi_value exports) {
    napi_property_descriptor properties[] = {
        {"threadInstructions", NULL, ThreadInstructions, NULL, NULL, NULL, napi_default, NULL},
        {"threadCycles", NULL, ThreadCycles, NULL, NULL, NULL, napi_default, NULL},
        {"processInstructions", NULL, ProcessInstructions, NULL, NULL, NULL, napi_default, NULL},
        {"processCycles", NULL, ProcessCycles, NULL, NULL, NULL, napi_default, NULL},
        {"backend", NULL, Backend, NULL, NULL, NULL, napi_default, NULL},
    };
    napi_define_properties(env, exports, sizeof(properties) / sizeof(properties[0]), properties);
    return exports;
}

#ifndef NODE_GYP_MODULE_NAME
#define NODE_GYP_MODULE_NAME icount
#endif
NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)

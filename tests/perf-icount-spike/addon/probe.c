// Linux-only diagnostic: opens the instructions counter on this thread with several attribute sets and prints what
// each one counts for a fixed loop, plus time enabled/running (running == 0 means the event was never scheduled).
// Build: cc -O1 -o probe probe.c && ./probe
#define _GNU_SOURCE
#include <errno.h>
#include <linux/perf_event.h>
#include <sys/ioctl.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/syscall.h>
#include <unistd.h>

static volatile uint64_t sink;

static void work(void) {
    uint64_t x = 0;
    for (uint64_t i = 0; i < 10000000; i++) {
        x = x * 31 + i;
    }
    sink = x;
}

static void probe(const char *name, int excludeKernel, int excludeIdle, int startDisabled, uint32_t type, uint64_t config) {
    struct perf_event_attr attr;
    memset(&attr, 0, sizeof(attr));
    attr.type = type;
    attr.size = sizeof(attr);
    attr.config = config;
    attr.disabled = startDisabled;
    attr.exclude_kernel = excludeKernel;
    attr.exclude_hv = 1;
    attr.exclude_idle = excludeIdle;
    attr.read_format = PERF_FORMAT_TOTAL_TIME_ENABLED | PERF_FORMAT_TOTAL_TIME_RUNNING;
    int fd = (int)syscall(SYS_perf_event_open, &attr, 0, -1, -1, 0);
    if (fd < 0) {
        printf("%-34s open failed: %s\n", name, strerror(errno));
        return;
    }
    if (startDisabled) {
        ioctl(fd, PERF_EVENT_IOC_RESET, 0);
        ioctl(fd, PERF_EVENT_IOC_ENABLE, 0);
    }
    uint64_t before[3] = {0, 0, 0};
    uint64_t after[3] = {0, 0, 0};
    ssize_t r1 = read(fd, before, sizeof(before));
    work();
    ssize_t r2 = read(fd, after, sizeof(after));
    printf("%-34s read=%zd/%zd count=%llu enabled_ns=%llu running_ns=%llu\n", name, r1, r2, (unsigned long long)(after[0] - before[0]),
           (unsigned long long)(after[1] - before[1]), (unsigned long long)(after[2] - before[2]));
    close(fd);
}

int main(void) {
    probe("hw instructions, user, idle-excl", 1, 1, 0, PERF_TYPE_HARDWARE, PERF_COUNT_HW_INSTRUCTIONS);
    probe("hw instructions, user", 1, 0, 0, PERF_TYPE_HARDWARE, PERF_COUNT_HW_INSTRUCTIONS);
    probe("hw instructions, user, ioctl-enable", 1, 0, 1, PERF_TYPE_HARDWARE, PERF_COUNT_HW_INSTRUCTIONS);
    probe("hw instructions, user+kernel", 0, 0, 0, PERF_TYPE_HARDWARE, PERF_COUNT_HW_INSTRUCTIONS);
    probe("hw cycles, user", 1, 0, 0, PERF_TYPE_HARDWARE, PERF_COUNT_HW_CPU_CYCLES);
    probe("sw task-clock (control)", 0, 0, 0, PERF_TYPE_SOFTWARE, PERF_COUNT_SW_TASK_CLOCK);
    return 0;
}

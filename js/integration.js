export function toBackendAviz(aviz) {
    return {
        recordId: aviz.recordId,
        permitId: aviz.cod,
        vehicleId: aviz.vehicul,
        operatorId: aviz.operator,
        timestamp: aviz.timestamp,
        volume: aviz.volum,
        transportType: aviz.mijloc,
        origin: aviz.provenienta,
        status: aviz.status,
    };
}

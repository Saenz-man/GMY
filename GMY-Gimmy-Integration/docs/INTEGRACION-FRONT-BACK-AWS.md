# Contrato de integración — Frontend, Backend, Gimmy y AWS

## Responsabilidades

**Backend** construye las funciones reales: búsqueda de ejercicios, detalle, rutinas, progreso y futuras operaciones.

**Frontend** construye la experiencia visual de GMY. Para el asistente sólo necesita implementar un componente que consuma `POST /chat`.

**PM / Integración AWS** mantiene `template.yaml`, variables, permisos, endpoints, eventos y pruebas end-to-end.

**Gimmy** interpreta lenguaje natural, explica la aplicación y llama tools que consumen funciones reales. No debe inventar respuestas operativas.

## Flujo de lectura

```text
Usuario
  ↓
Frontend GMY
  ↓
POST /chat
  ↓
Gimmy (Lambda + Bedrock + Strands)
  ↓ tool
GMY Backend API
  ↓
Lambda Backend
  ↓
Respuesta real
  ↓
Gimmy
  ↓ streaming
Frontend
```

## Arquitectura por eventos — siguiente integración

Las consultas que requieren respuesta inmediata pueden permanecer síncronas:

```text
API Gateway → Lambda → datos
```

Las operaciones de negocio que deban desacoplarse se integrarán con eventos:

```text
Lambda / API
    ↓
EventBridge
    ↓
SQS
    ↓
Consumer Lambda
    ↓
DynamoDB / proceso destino
```

Ejemplos futuros de eventos:

- `WorkoutCreated`
- `ExerciseCompleted`
- `ProgressUpdated`
- `RoutineGenerated`

No se agregan todavía al template porque deben incorporarse cuando Backend entregue la función y el contrato de evento correspondiente.

## Checklist PM para aceptar una función Backend

1. Nombre funcional.
2. Método y endpoint o nombre del evento.
3. JSON de entrada.
4. JSON de salida.
5. Errores esperados.
6. Lambda responsable.
7. Recursos AWS requeridos.
8. Variables de entorno.
9. Permisos IAM.
10. Prueba end-to-end aprobada desde Frontend o Gimmy.

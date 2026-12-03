// Embedded copy of docs/catalog/processes/order-to-cash.bpmn (tests fail if they drift).
export const ORDER_TO_CASH_BPMN = String.raw`<?xml version="1.0" encoding="UTF-8"?>
<!-- BPMN 2.0. Each task names the app that performs it; message events name the event contract in events.asyncapi.yaml. -->
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:f="https://flutics.dev/bpmn" targetNamespace="https://flutics.dev/processes" id="defs">
  <message id="msg_confirmed" name="sales.order_confirmed.v1"/>
  <message id="msg_wo" name="production.work_order_completed.v1"/>
  <message id="msg_delivered" name="shipping.shipment_delivered.v1"/>
  <message id="msg_paid" name="billing.invoice_paid.v1"/>
  <process id="order_to_cash" name="Pedido ao recebimento" isExecutable="false">
    <startEvent id="start" name="Contrato assinado"/>
    <task id="confirm" name="Confirmar pedido" f:app="sales"/>
    <intermediateThrowEvent id="e1" name="order_confirmed"><messageEventDefinition messageRef="msg_confirmed"/></intermediateThrowEvent>
    <parallelGateway id="fork"/>
    <task id="reserve" name="Reservar estoque" f:app="inventory"/>
    <task id="receivable" name="Abrir recebível" f:app="billing"/>
    <task id="produce" name="Produzir" f:app="production"/>
    <intermediateThrowEvent id="e2" name="work_order_completed"><messageEventDefinition messageRef="msg_wo"/></intermediateThrowEvent>
    <parallelGateway id="join"/>
    <task id="ship" name="Expedir" f:app="shipping"/>
    <intermediateThrowEvent id="e3" name="shipment_delivered"><messageEventDefinition messageRef="msg_delivered"/></intermediateThrowEvent>
    <task id="invoice" name="Faturar e receber" f:app="billing"/>
    <intermediateThrowEvent id="e4" name="invoice_paid"><messageEventDefinition messageRef="msg_paid"/></intermediateThrowEvent>
    <task id="close" name="Encerrar pedido" f:app="sales"/>
    <endEvent id="end" name="Pedido encerrado"/>
    <sequenceFlow sourceRef="start" targetRef="confirm"/>
    <sequenceFlow sourceRef="confirm" targetRef="e1"/>
    <sequenceFlow sourceRef="e1" targetRef="fork"/>
    <sequenceFlow sourceRef="fork" targetRef="reserve"/>
    <sequenceFlow sourceRef="fork" targetRef="receivable"/>
    <sequenceFlow sourceRef="fork" targetRef="produce"/>
    <sequenceFlow sourceRef="produce" targetRef="e2"/>
    <sequenceFlow sourceRef="reserve" targetRef="join"/>
    <sequenceFlow sourceRef="e2" targetRef="join"/>
    <sequenceFlow sourceRef="join" targetRef="ship"/>
    <sequenceFlow sourceRef="ship" targetRef="e3"/>
    <sequenceFlow sourceRef="e3" targetRef="invoice"/>
    <sequenceFlow sourceRef="receivable" targetRef="invoice"/>
    <sequenceFlow sourceRef="invoice" targetRef="e4"/>
    <sequenceFlow sourceRef="e4" targetRef="close"/>
    <sequenceFlow sourceRef="close" targetRef="end"/>
  </process>
</definitions>
`;

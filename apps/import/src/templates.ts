import type { EntityId } from './dolibarr';

const CUSTOMERS = `Id;Name;Nome alternativo;Código de Cliente;Endereço;CEP;Município;Estado/Província;Country;Código do país;Phone;E-mail;ID profissional 1;
101;Comercial Aurora Ltda;Aurora;CLI-AUR;Rua das Flores, 100;01310-200;São Paulo;SP;Brazil;BR;1133334444;compras@aurora.example;12.345.678/0001-90;`;

const CONTACTS = `ID do contato;Sobrenome;Primeiro nome;Cargo;EMail;Phone;Mobile;ID da empresa;Company name;
201;Compras;Central;Analista de compras;compras@aurora.example;1133334444;11988887777;101;Comercial Aurora Ltda;`;

const PRODUCTS = `Id;Ref.;Label;Type;Preço Unit. (liq.);Preço Unit. Total;
301;SKU-AUR-01;Painel LED 40W;0;1.234,56;1.234,56;`;

const LOCATIONS = `Id;Ref.;Label;
1;WH-01;Armazém principal;`;

const STOCK_BALANCES = `Ref.;SKU;Quantidade;Armazém;Custo;
STK-01;SKU-AUR-01;12,5;WH-01;99,90;`;

const QUOTES = `Ref. proposta;Company name;Status;Data proposta;Data de validade;Ref. produto;Quantidade;Preço Unit. (liq.);
PROP-2024-01;Comercial Aurora Ltda;1;15/03/2024;15/04/2024;SKU-AUR-01;10;1234,56;
PROP-2024-01;Comercial Aurora Ltda;1;15/03/2024;15/04/2024;SKU-AUR-02;2;500,00;`;

const ORDERS = `Ref. pedido;Company name;Ref. proposta;Status;Data de entrega;Ref. produto;Quantidade;Preço Unit. (liq.);
PED-2024-01;Comercial Aurora Ltda;PROP-2024-01;1;20/04/2024;SKU-AUR-01;10;1234,56;`;

const INVOICES = `ID da empresa;Company name;ID fatura;Ref. fatura;Invoice date;Data Vencimento;Total (sem imposto);Total;Total do ICMS;Pago completamente;Status da fatura;
101;Comercial Aurora Ltda;401;FAT-2024-001;15/03/2024;15/04/2024;1.000,00;1.100,00;100,00;0;1;`;

const PAYMENTS = `ID da empresa;Company name;ID fatura;Ref. fatura;Total;Paid completely;Status da fatura;ID pagamento;Ref. do pagamento;Valor Pagamento;Valor do pagamento distribuído na fatura;Date of payment;Forma de pagamento (etiqueta);
101;Comercial Aurora Ltda;401;FAT-2024-001;1.100,00;0;1;501;PG-2024-001;550,00;550,00;10/04/2024;PIX;`;

const CREDIT_NOTES = `Id;Ref.;ID fatura;Ref. fatura origem;Valor;Data;Motivo;
601;NC-2024-001;401;FAT-2024-001;120,00;20/04/2024;Ajuste de serviço;`;

const SUPPLIERS = `Id;Nome;Código de fornecedor;Phone;E-mail;ID profissional 1;Estado;Condições de pagamento;
701;Fornecedor Alfa Ltda;FOR-ALF;1133331000;compras@fornecedor-alfa.example;12.345.678/0001-91;Ativo;30 dias;`;

const SUPPLIER_BILLS = `Id;Ref. fatura fornecedor;Fornecedor;Invoice number;Invoice date;Data Vencimento;Total;Pago completamente;Status;
801;FF-2024-010;Fornecedor Alfa Ltda;NF-88901;10/03/2024;10/04/2024;2.345,67;0;Não pago;`;

const BY_ENTITY: Record<EntityId, string> = {
  customers: CUSTOMERS,
  contacts: CONTACTS,
  products: PRODUCTS,
  locations: LOCATIONS,
  stockBalances: STOCK_BALANCES,
  suppliers: SUPPLIERS,
  quotes: QUOTES,
  orders: ORDERS,
  invoices: INVOICES,
  payments: PAYMENTS,
  creditNotes: CREDIT_NOTES,
  supplierBills: SUPPLIER_BILLS,
};

export function templateCsv(entity: EntityId): string {
  return BY_ENTITY[entity];
}
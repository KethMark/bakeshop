import { type Customer } from "@/components/customers/schema";
import { type Order } from "@/components/orders/schema";


export const orderData: Order[] =  [
  {
    "id": 1,
    "orderId": "ORD-2026-001",
    "name": "Maria Santos",
    "product": "Strawberry Dream",
    "status": "Done",
    "amount": "$250.00"
  },
  {
    "id": 2,
    "orderId": "ORD-2026-002",
    "name": "John Reyes",
    "product": "Chocolate Ganache",
    "status": "In process",
    "amount": "$120.00"
  },
  {
    "id": 3,
    "orderId": "ORD-2026-003",
    "name": "Angela Cruz",
    "product": "Vanilla Bean Cupcake",
    "status": "Done",
    "amount": "$85.00"
  },
  {
    "id": 4,
    "orderId": "ORD-2026-004",
    "name": "Mark Dela Cruz",
    "product": "Berry Celebration",
    "status": "In process",
    "amount": "$145.00"
  },
  {
    "id": 5,
    "orderId": "ORD-2026-005",
    "name": "Sofia Garcia",
    "product": "Strawberry Dream",
    "status": "In process",
    "amount": "$250.00"
  },
  {
    "id": 6,
    "orderId": "ORD-2026-006",
    "name": "Daniel Flores",
    "product": "Chocolate Ganache",
    "status": "Done",
    "amount": "$120.00"
  },
  {
    "id": 7,
    "orderId": "ORD-2026-007",
    "name": "Isabella Torres",
    "product": "Vanilla Bean Cupcake",
    "status": "In process",
    "amount": "$85.00"
  },
  {
    "id": 8,
    "orderId": "ORD-2026-008",
    "name": "Gabriel Mendoza",
    "product": "Berry Celebration",
    "status": "Done",
    "amount": "$145.00"
  },
  {
    "id": 9,
    "orderId": "ORD-2026-009",
    "name": "Camille Bautista",
    "product": "Strawberry Dream",
    "status": "Done",
    "amount": "$250.00"
  },
  {
    "id": 10,
    "orderId": "ORD-2026-010",
    "name": "Nathan Villanueva",
    "product": "Chocolate Ganache",
    "status": "In process",
    "amount": "$120.00"
  }
]


export const customerData: Customer[] = [
  {
    id: 1,
    name: "Maria Santos",
    orders: 4,
    totalSpent: "$890.00",
    createdAt: "2026-01-14T09:30:00Z",
    address: "12 Rizal Street, Barangay Poblacion, Dumaguete City",
  },
  {
    id: 2,
    name: "John Reyes",
    orders: 2,
    totalSpent: "$240.00",
    createdAt: "2026-02-03T14:15:00Z",
    address: "45 Mabini Avenue, Barangay Lahug, Cebu City",
  },
  {
    id: 3,
    name: "Angela Cruz",
    orders: 3,
    totalSpent: "$310.00",
    createdAt: "2026-02-21T11:00:00Z",
    address: "8 Sampaguita Lane, Barangay Banilad, Cebu City philippines",
  },
  {
    id: 4,
    name: "Mark Dela Cruz",
    orders: 1,
    totalSpent: "$145.00",
    createdAt: "2026-03-09T16:45:00Z",
    address: "27 Bonifacio Drive, Barangay Tinago, Tanjay City",
  },
  {
    id: 5,
    name: "Sofia Garcia",
    orders: 5,
    totalSpent: "$1,050.00",
    createdAt: "2026-03-30T08:20:00Z",
    address: "103 Osmeña Boulevard, Barangay Capitol Site, Cebu City",
  },
  {
    id: 6,
    name: "Daniel Flores",
    orders: 2,
    totalSpent: "$265.00",
    createdAt: "2026-04-18T13:10:00Z",
    address: "6 Magsaysay Road, Barangay Bantayan, Dumaguete City",
  },
  {
    id: 7,
    name: "Isabella Torres",
    orders: 1,
    totalSpent: "$85.00",
    createdAt: "2026-05-07T10:05:00Z",
    address: "59 Luna Street, Barangay Mabolo, Cebu City",
  },
  {
    id: 8,
    name: "Gabriel Mendoza",
    orders: 3,
    totalSpent: "$415.00",
    createdAt: "2026-06-25T15:40:00Z",
    address: "31 Aguinaldo Street, Barangay Poblacion, Bais City",
  },
  {
    id: 9,
    name: "Camille Bautista",
    orders: 6,
    totalSpent: "$1,320.00",
    createdAt: "2026-08-12T12:30:00Z",
    address: "74 Quezon Avenue, Barangay Talamban, Cebu City",
  },
  {
    id: 10,
    name: "Nathan Villanueva",
    orders: 2,
    totalSpent: "$270.00",
    createdAt: "2026-10-02T09:00:00Z",
    address: "19 Jacinto Street, Barangay Daro, Dumaguete City",
  },
];
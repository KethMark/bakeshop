export const categories = [
  "Cakes",
  "Cupcakes",
  "Tarts",
  "Seasonal",
] as const;

export type Category = (typeof categories)[number];

export type Product = {
  id: number;
  name: string;
  category: Category;
  price: number;
  sold: number;
  stock: number;
  image: string;
  description: string;
};

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const products: Product[] = [
  {
    id: 1,
    name: "Strawberry Dream",
    category: "Cakes",
    price: 850,
    sold: 200,
    stock: 12,
    image:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=700&q=85",
    description:
      "Light vanilla sponge layered with fresh strawberries and whipped cream.",
  },
  {
    id: 2,
    name: "Chocolate Ganache",
    category: "Cakes",
    price: 950,
    sold: 184,
    stock: 8,
    image:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=85",
    description:
      "Enjoy our rich Chocolate Ganache Cake, made with soft chocolate sponge and layers of smooth, creamy ganache. Each slice delivers a balanced sweetness and a deep cocoa flavor, finished with elegant chocolate swirls. Perfect for birthdays, family gatherings, or a simple treat after dinner. Serve slightly chilled for a firm texture, or let it rest before serving for a softer bite. Store in the refrigerator and keep covered to preserve freshness. Share with friends and make every celebration sweeter",
  },
  {
    id: 3,
    name: "Vanilla Bean",
    category: "Cakes",
    price: 750,
    sold: 156,
    stock: 0,
    image:
      "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=700&q=85",
    description:
      "Soft vanilla cake with delicate buttercream frosting.",
  },
  {
    id: 4,
    name: "Berry Celebration",
    category: "Cakes",
    price: 1100,
    sold: 208,
    stock: 6,
    image:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=700&q=85",
    description:
      "Fluffy cake layers topped with fresh berries and cream.",
  },
  {
    id: 5,
    name: "Vanilla Cupcake",
    category: "Cupcakes",
    price: 85,
    sold: 320,
    stock: 24,
    image:
      "https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=700&q=85",
    description:
      "A vanilla cupcake topped with a swirl of buttercream.",
  },
  {
    id: 6,
    name: "Chocolate Cupcake",
    category: "Cupcakes",
    price: 95,
    sold: 280,
    stock: 18,
    image:
      "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=700&q=85",
    description:
      "Soft chocolate sponge with rich cocoa frosting.",
  },
  {
    id: 7,
    name: "Berry Tart",
    category: "Tarts",
    price: 180,
    sold: 124,
    stock: 10,
    image:
      "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=85",
    description:
      "Buttery pastry filled with smooth cream and fresh berries.",
  },
  {
    id: 8,
    name: "Seasonal Berry Cake",
    category: "Seasonal",
    price: 1050,
    sold: 96,
    stock: 0,
    image:
      "https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=700&q=85",
    description:
      "A seasonal cake featuring fresh berries and whipped cream.",
  },
    {
    id: 9,
    name: "Strawberry Cupcake",
    category: "Cupcakes",
    price: 110,
    sold: 145,
    stock: 16,
    image:
      "https://images.unsplash.com/photo-1426869981800-95ebf51ce900?auto=format&fit=crop&w=700&q=85",
    description:
      "A fluffy cupcake topped with strawberry buttercream.",
  },
  {
    id: 10,
    name: "Lemon Tart",
    category: "Tarts",
    price: 160,
    sold: 98,
    stock: 12,
    image:
      "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=700&q=85",
    description:
      "Crisp buttery pastry filled with smooth, tangy lemon cream.",
  },
  {
    id: 11,
    name: "Apple Tart",
    category: "Tarts",
    price: 175,
    sold: 112,
    stock: 8,
    image:
      "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=700&q=85",
    description:
      "A golden pastry tart layered with apples and a hint of cinnamon.",
  },
  {
    id: 12,
    name: "Holiday Chocolate Cake",
    category: "Seasonal",
    price: 1250,
    sold: 64,
    stock: 5,
    image:
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=700&q=85",
    description:
      "A festive chocolate cake made for sharing during the holidays.",
  },
  {
    id: 13,
    name: "Christmas Cupcakes",
    category: "Seasonal",
    price: 150,
    sold: 180,
    stock: 24,
    image:
      "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=700&q=85",
    description:
      "Seasonal cupcakes topped with buttercream for a festive treat.",
  },
    // Cakes — adds 2 more
  {
    id: 14,
    name: "Classic Chocolate Cake",
    category: "Cakes",
    price: 900,
    sold: 132,
    stock: 7,
    image:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=85",
    description:
      "Moist chocolate layers finished with creamy chocolate frosting.",
  },
  {
    id: 15,
    name: "Vanilla Celebration",
    category: "Cakes",
    price: 1150,
    sold: 86,
    stock: 5,
    image:
      "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=700&q=85",
    description:
      "A vanilla layer cake with smooth buttercream for special occasions.",
  },

  // Cupcakes — adds 3 more
  {
    id: 16,
    name: "Caramel Cupcake",
    category: "Cupcakes",
    price: 105,
    sold: 156,
    stock: 20,
    image:
      "https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=700&q=85",
    description:
      "Soft vanilla sponge topped with caramel buttercream.",
  },
  {
    id: 17,
    name: "Mocha Cupcake",
    category: "Cupcakes",
    price: 115,
    sold: 124,
    stock: 15,
    image:
      "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=700&q=85",
    description:
      "Chocolate and coffee sponge with a smooth mocha frosting.",
  },
  {
    id: 18,
    name: "Lemon Cupcake",
    category: "Cupcakes",
    price: 100,
    sold: 93,
    stock: 0,
    image:
      "https://images.unsplash.com/photo-1426869981800-95ebf51ce900?auto=format&fit=crop&w=700&q=85",
    description:
      "A light lemon cupcake topped with tangy citrus buttercream.",
  },

  // Tarts — adds 3 more
  {
    id: 19,
    name: "Strawberry Tart",
    category: "Tarts",
    price: 190,
    sold: 147,
    stock: 10,
    image:
      "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=85",
    description:
      "Buttery pastry filled with vanilla cream and fresh strawberries.",
  },
  {
    id: 20,
    name: "Caramel Custard Tart",
    category: "Tarts",
    price: 170,
    sold: 105,
    stock: 14,
    image:
      "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=700&q=85",
    description:
      "A crisp pastry shell with silky custard and a caramel finish.",
  },
  {
    id: 21,
    name: "Cinnamon Pear Tart",
    category: "Tarts",
    price: 185,
    sold: 78,
    stock: 6,
    image:
      "https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=700&q=85",
    description:
      "Tender pear slices baked in buttery pastry with warm cinnamon.",
  },

  // Seasonal — adds 3 more
  {
    id: 22,
    name: "Holiday Vanilla Cake",
    category: "Seasonal",
    price: 1200,
    sold: 52,
    stock: 4,
    image:
      "https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=700&q=85",
    description:
      "A festive vanilla cake layered with cream for holiday gatherings.",
  },
  {
    id: 23,
    name: "Summer Berry Tart",
    category: "Seasonal",
    price: 210,
    sold: 89,
    stock: 9,
    image:
      "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=700&q=85",
    description:
      "A seasonal tart filled with cream and a colorful selection of berries.",
  },
  {
    id: 24,
    name: "Festive Chocolate Cupcake",
    category: "Seasonal",
    price: 145,
    sold: 116,
    stock: 18,
    image:
      "https://images.unsplash.com/photo-1519869325930-281384150729?auto=format&fit=crop&w=700&q=85",
    description:
      "A rich chocolate cupcake topped with festive buttercream.",
  },
];
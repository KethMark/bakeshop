import { ChatMessage } from "@/components/sugar/chat";
import { createChat } from "@shadcn/helpers/ai-sdk";

export const chat = createChat<ChatMessage>()
  .user("Can you suggest a cake for a birthday party of 10 people?")
  .sleep(600)
  .assistant(({ writer }) => {
    writer.reasoning(
      "Ten guests means a cake that serves about 10 to 12 slices. I should check which cakes are in the menu and available before I suggest anything.",
    );
    writer.sleep(400);
    writer
      .tool("runCommand", {
        input: { command: "whiskly menu --category cakes --serves 10" },
      })
      .sleep(800)
      .output({
        stdout:
          "Chocolate Fudge Cake (8in, serves 10-12) $38\nStrawberry Shortcake (8in, serves 10-12) $42\nRed Velvet Cake (8in, serves 10-12) $40",
      });
    writer.sleep(500);
    writer.text(`Three of our cakes fit a party of 10. Here are my picks:
- **Chocolate Fudge Cake** - rich and a safe crowd-pleaser, $38.
- **Strawberry Shortcake** - light and fresh, good for a daytime party, $42.
- **Red Velvet Cake** - classic with cream cheese frosting, $40.

If kids are coming, I'd go with the **Chocolate Fudge Cake**. It is the one that usually disappears first.
`);
  })
  .user("Can it be nut-free? One of the guests has an allergy.")
  .sleep(600)
  .assistant(({ writer }) => {
    writer.reasoning(
      "This is an allergy question, so I should check the ingredient list instead of guessing. I will look up the allergen info for the three cakes.",
    );
    writer.sleep(400);
    writer
      .tool("runCommand", {
        input: {
          command:
            "whiskly allergens --items chocolate-fudge,strawberry-shortcake,red-velvet",
        },
      })
      .sleep(800)
      .output({
        stdout:
          "chocolate-fudge: milk, eggs, wheat, soy\nstrawberry-shortcake: milk, eggs, wheat\nred-velvet: milk, eggs, wheat, soy",
      });
    writer.sleep(500);
    writer.text(`None of the three cakes list nuts as an ingredient, but please read this part:
- Our kitchen also handles nut products, so **cross-contact is possible**.
- For a serious allergy, add a note at checkout, or message the shop so the baker can prepare it with extra care.

The **Strawberry Shortcake** has the shortest ingredient list, so it is the simplest option to confirm with the baker.
`);
  })
  .user("Great. How do I order it for Saturday?")
  .sleep(600)
  .assistant(({ writer }) => {
    writer
      .tool("runCommand", {
        input: {
          command: "whiskly slots --item strawberry-shortcake --day saturday",
        },
      })
      .sleep(1200)
      .output({
        stdout:
          "Saturday pickup slots: 10:00 AM, 1:00 PM, 4:00 PM\nOrders close Friday 6:00 PM",
      });
    writer.sleep(500);
    writer.text(`Saturday pickup is available. Here is how to order:
1. Add the **Strawberry Shortcake** to your cart.
2. Choose a pickup time: **10:00 AM**, **1:00 PM** or **4:00 PM**.
3. Add your allergy note and a message for the cake, if you want one.

Orders for Saturday close **Friday at 6:00 PM**, so it is best to place it early.
`);
  })
  .user('Can you write "Happy Birthday Mia" on the cake?')
  .sleep(600)
  .assistant(({ writer }) => {
    writer.reasoning(
      "Custom writing is a common request. I should check if there is a character limit and any extra fee before I say yes.",
    );
    writer.sleep(400);
    writer
      .tool("runCommand", {
        input: {
          command: "whiskly options --item strawberry-shortcake --type message",
        },
      })
      .sleep(800)
      .output({
        stdout:
          "Custom message: free, up to 30 characters\nColors: white, pink, chocolate\nExtra candles: $2 per pack",
      });
    writer.sleep(500);
    writer.text(`Yes, and it is free. "Happy Birthday Mia" is 19 characters, so it fits the 30 character limit.
- **Message color:** white, pink or chocolate. Pink looks lovely on strawberry.
- **Candles:** an extra pack is **$2**, if you need more than the standard set.

Just type the message in the **cake note** field at checkout.
`);
  })
  .user("Do you have anything small for the kids who don't like cake?")
  .sleep(600)
  .assistant(({ writer }) => {
    writer.reasoning(
      "The person wants an alternative for a few kids. Cupcakes or cookies are easy to share, so I will check what is available for Saturday.",
    );
    writer.sleep(400);
    writer
      .tool("runCommand", {
        input: {
          command: "whiskly menu --category cupcakes,cookies --day saturday",
        },
      })
      .sleep(900)
      .output({
        stdout:
          "Vanilla Cupcake (box of 6) $14\nChocolate Chip Cookies (box of 6) $12\nSprinkle Sugar Cookies (box of 6) $13",
      });
    writer.sleep(500);
    writer.text(`Here are three easy options for the kids:
- **Sprinkle Sugar Cookies** - colorful and fun, $13 for 6.
- **Chocolate Chip Cookies** - always a hit, $12 for 6.
- **Vanilla Cupcakes** - small and easy to hand out, $14 for 6.

The **Sprinkle Sugar Cookies** are my pick for a kids' party, since they are easy to grab and not messy.
`);
  })
  .user("Okay, add the cookies. What is my total?")
  .sleep(600)
  .assistant(({ writer }) => {
    writer
      .tool("runCommand", {
        input: {
          command:
            "whiskly cart add sprinkle-sugar-cookies --qty 1 && whiskly cart total",
        },
      })
      .sleep(1400)
      .output({
        stdout:
          "Strawberry Shortcake x1  $42.00\nSprinkle Sugar Cookies x1  $13.00\nSubtotal  $55.00\nPickup  Free\nTotal  $55.00",
      });
    writer.sleep(500);
    writer.text(`I added the cookies. Here is your cart:
- Strawberry Shortcake: **$42.00**
- Sprinkle Sugar Cookies: **$13.00**
- Pickup: **Free**

Your total is **$55.00**. You can pay at checkout when you confirm your pickup time.
`);
  })
  .user("How should I store the cake until the party?")
  .sleep(600)
  .assistant(({ writer }) => {
    writer.reasoning(
      "This is a general care question and does not need a tool. A fresh cream cake should stay cold, and I should mention taking it out before serving.",
    );
    writer.sleep(500);
    writer.text(`A few tips to keep it fresh:
- **Keep it refrigerated** in the box until about **30 to 45 minutes** before serving. The strawberry cream needs to stay cold.
- **Take it out early** so the cake softens a little and the flavor is better.
- **Keep it flat.** Don't stack anything on top of the box, and don't tilt it in the car.
- **Leftovers** can go back in the fridge and are best eaten within **2 days**.

If you pick it up at 1:00 PM and the party starts at 3:00 PM, put it straight into the fridge when you get home.
`);
  });
# **\<Feature Name\>**

## Technical Specification

| Document Author | *\<Your name here\>* |
| :---- | :---- |
| **Reviewers** | *\<Individuals who need to approve a design prior to implementation. Please list [Ryan Miller](mailto:ryan.miller@highspot.com) for all COG features.\>* |
| **Stakeholders** | *\<Individuals who may be impacted by this work or have subject matter expertise–consider the* [25-75 Rule](https://app.highspot.com/items/5872f2ac127958767017f5d7?lfrm=srp.0#7)*\>* |
| **Jira** | *HS-XXXXX* |
| **Document Status** | *One of: Work in Progress, Review, Ready* |
| **Feature Flag(s)** | *If we are gating this feature with one or more feature flags, add them here. Otherwise, N/A.* |

# 

# **Introduction**

*Describe in one to two paragraphs the problem being solved. The purpose of this section is to help readers understand whether they are the right audience for this specification and whether the problem being addressed is of relevance to them.*

# **Out-of-Scope**

*What problems aren’t we solving with the specification? This will help head-off questions as reviewers peruse the rest of the document, or help us catch cases where we failed to account for functionality that does need to be addressed.*

# **Relevant Data**

***\[Joint Dev \+ PM effort where PM provides input for customer data where needed\]** What are relevant data points regarding the usage of the service/feature that will help us evaluate the implications of deprecating this service/feature?* 

# 

| No. | Type of data | Metric | Value | Callout |
| :---- | :---- | :---- | :---- | :---- |
| 1 | *Customer Metrics* | *% of Highspot sessions where a customer has engaged (clicked/viewed) this feature or service* | *55%* | *This service/feature has above average usage in Highspot \- note that most features have 40% clicks/views per Highspot session* |
| *2* | *Technical Metrics* | *% of P1/P2 security bugs for COG* | *23%* | *This service/feature has above average P1 or P2 security bugs, relative to other features in COG* |
| *3* | *Operational Cost (if applicable)* | *Cost of AWS services used (e.g. EC2/S3* | *$$* | *This service/feature has above average or below average cost relative to other features in COG* |
|  |  |  |  |  |
|  |  |  |  |  |

# 

# **Considered Solutions**

*In most cases, there will be multiple engineering solutions to a single product problem. Use this section to outline, at a high-level, which you’ve considered. You should use sufficient detail to help your readers understand the tradeoffs, but save your most in-depth technical breakdown for your chosen solution. List the pros and cons of each.*

# **Chosen Solution**

*Use this section to describe why you chose the solution you did. It should draw on the pros and cons you listed for each solution in the “Considered Solutions” section.* 

# **Implementation**

*Use this section to describe, in detail, how you’ll approach the implementation of your chosen solution. This section will have a major bearing on how we sequence the work to be accomplished and how we will structure our Jira tickets.* 

# **Testing Strategy**

*Use this section to describe how we approach testing the various aspects of your solution, ranging from unit test suites to manual testing by the QA team. Start with the most critical scenarios.*

# **Deployment Plan**

*This section might be a couple sentences, or it might be several paragraphs. If your feature requires migration of data, or other complex steps after the code enters production, detail them here. This is a great place to describe how and when we’ll turn on feature flags, or whether we need to make updates to a release plan.*

# 

# **Stakeholders**

***\[Joint Dev \+ PM effort\]** This section might be a couple sentences, or it might be several paragraphs. If the system/feature deprecation requires multiple other crews/pillars to be notified or other functional stakeholders, list them here along with expected actions for each crew/pillar.*

# 

| No. | Stakeholder (Crew/Function) | Point-of-Contact | Action |
| :---- | :---- | :---- | :---- |
| 1 | *Services* | *[Alex Moisi](mailto:alex.moisi@highspot.com)* | *Inform customers about deprecation/migration; List of customers (e.g.)* |

# 

# **Non-Functional Requirements**

*Use this section to outline any non-functional requirements (NFRs) that need to be addressed. I’ve added a few below, drawn from our “One Pager” template, but you are welcome to add any others that you feel are relevant.* 

## **Security**

*Should our product security team be involved? Are we changing how we handle sensitive information?*  

## **Performance**

*How might this feature adversely affect the performance of the application?* 

## **Observability**

*Do we need to add any monitoring to ensure this feature is working as expected? How will we know if something goes awry?*

## **Accessibility**

*Especially for features that involve our web client, how will we ensure the components we author remain accessible?*

## **Portability**

*Do we expect this feature to behave differently on mobile devices than desktop clients? Do we plan to support one instead of the other? How will this feature affect the Highspot mobile app?* 

